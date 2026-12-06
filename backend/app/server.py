"""Building the server: database, starter content, the API routes and the website.

Settings come from the environment:

  DATABASE_URL            a Postgres address; without it a SQLite file in backend/data is used
  EXAMAPP_ADMIN_PASSWORD  twelve characters or more switches the admin page on
  EXAMAPP_STATIC          the folder of the built website, when this server should serve it
  EXAMAPP_CORS_ORIGINS    extra web addresses allowed to call the API, comma separated
"""

from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import func, select

from . import routes_admin, routes_auth, routes_study, routes_tests
from .accounts import MIN_ADMIN_PASSWORD, LoginBrake, Throttle
from .catalog import SEED_DIR, load_questions, sync_catalog
from .db import open_database
from .models import Question
from .site import serve_site

log = logging.getLogger("examapp")

# The phone app is the same website packed into an app, served from these addresses
# on the phone, so its calls to the API come from another origin and must be allowed.
APP_ORIGINS = ["https://localhost", "http://localhost", "capacitor://localhost"]
DEV_ORIGINS = ["http://127.0.0.1:5183", "http://localhost:5183", "http://127.0.0.1:4183", "http://localhost:4183"]


def create_app(
    *,
    database: str | None = None,
    admin_password: str | None = None,
    static: Path | None = None,
    seed_dir: Path | None = SEED_DIR,
) -> FastAPI:
    database = database if database is not None else os.environ.get("DATABASE_URL")
    if admin_password is None:
        admin_password = os.environ.get("EXAMAPP_ADMIN_PASSWORD", "")
    if admin_password and len(admin_password) < MIN_ADMIN_PASSWORD:
        log.warning("EXAMAPP_ADMIN_PASSWORD is shorter than %d characters: the admin page stays off", MIN_ADMIN_PASSWORD)
        admin_password = ""
    if static is None and os.environ.get("EXAMAPP_STATIC"):
        static = Path(os.environ["EXAMAPP_STATIC"])

    engine, sessions = open_database(database)
    if seed_dir is not None:
        with sessions() as db:
            sync_catalog(db, seed_dir)
            added = load_questions(db, seed_dir)
            db.commit()
            if added:
                log.info("added %d starter questions", added)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        yield
        engine.dispose()

    app = FastAPI(title="Exam app", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.state.sessions = sessions
    app.state.admin_password = admin_password
    app.state.login_brake = LoginBrake()
    # Phone networks in Nepal put thousands of people behind one address, so these are loose:
    # they stop a script, not a classroom.
    app.state.guest_throttle = Throttle(limit=300, window=3600)
    app.state.signup_throttle = Throttle(limit=40, window=3600)
    app.state.admin_throttle = Throttle(limit=5, window=15 * 60)

    extra = [origin.strip() for origin in os.environ.get("EXAMAPP_CORS_ORIGINS", "").split(",") if origin.strip()]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=APP_ORIGINS + DEV_ORIGINS + extra,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type", "X-Admin-Token"],
        max_age=86400,
    )

    @app.exception_handler(RequestValidationError)
    async def not_understood(_request: Request, error: RequestValidationError) -> JSONResponse:
        first = error.errors()[0] if error.errors() else {}
        where = ".".join(str(part) for part in first.get("loc", ()) if part not in ("body", "query", "path"))
        detail = f"{where}: {first.get('msg', 'not understood')}" if where else "That request was not understood."
        return JSONResponse(status_code=400, content={"detail": detail})

    @app.get("/api/health")
    def health() -> dict:
        with sessions() as db:
            total = db.scalar(select(func.count()).select_from(Question).where(Question.active)) or 0
        body: dict = {"ok": True, "questions": total}
        # On Render this says which commit is running, so a deploy can be checked from outside.
        commit = os.environ.get("RENDER_GIT_COMMIT", "")
        if commit:
            body["build"] = commit[:7]
        return body

    app.include_router(routes_auth.router)
    app.include_router(routes_study.router)
    app.include_router(routes_tests.router)
    app.include_router(routes_admin.router)
    app.include_router(routes_admin.guarded)
    serve_site(app, static)  # last: it answers every address the API has not claimed
    return app
