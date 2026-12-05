"""Opening the database: a SQLite file by default, Postgres when DATABASE_URL says so."""

from __future__ import annotations

from pathlib import Path

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from .models import Base

DEFAULT_DATABASE = Path(__file__).resolve().parent.parent / "data" / "exam.db"


def database_url(value: str | None) -> str:
    """The address SQLAlchemy needs. Hosts hand out postgres:// addresses; the driver here is psycopg 3."""
    if not value:
        DEFAULT_DATABASE.parent.mkdir(parents=True, exist_ok=True)
        return f"sqlite:///{DEFAULT_DATABASE.as_posix()}"
    for prefix in ("postgres://", "postgresql://"):
        if value.startswith(prefix):
            return "postgresql+psycopg://" + value[len(prefix) :]
    return value


def open_database(value: str | None) -> tuple[Engine, sessionmaker[Session]]:
    url = database_url(value)
    if url.startswith("sqlite"):
        engine = create_engine(url, connect_args={"check_same_thread": False})

        @event.listens_for(engine, "connect")
        def _tune(connection, _record) -> None:
            cursor = connection.cursor()
            cursor.execute("PRAGMA journal_mode=WAL")
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.execute("PRAGMA busy_timeout=5000")
            cursor.close()

    else:
        # A free hosted Postgres drops idle connections, so each one is checked before use.
        # Hosts such as Neon hand out a pooled address (PgBouncer in transaction mode), where a
        # statement prepared on one server connection may be run on another, so psycopg's
        # automatic prepared statements are switched off.
        engine = create_engine(
            url,
            pool_pre_ping=True,
            pool_recycle=300,
            pool_size=5,
            max_overflow=5,
            connect_args={"prepare_threshold": None},
        )
    Base.metadata.create_all(engine)
    return engine, sessionmaker(engine, expire_on_commit=False)
