"""Serving the built frontend from the same server as the API.

In development Vite serves the pages and proxies the API. In production there
is one server: this module hands out the files of the built site and falls
back to its index.html for the app's own addresses (/practice, /test/12, ...),
which exist only inside the page.
"""

from __future__ import annotations

import mimetypes
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse

mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("font/woff2", ".woff2")

FOREVER = "public, max-age=31536000, immutable"  # file names under /assets/ change when their contents do
ALWAYS_ASK = "no-cache"  # the page and the service worker: a new deploy must show at the next load


def find(site: Path, path: str) -> tuple[Path, str] | None:
    """The file to send for a request path, with its caching rule, or None for a 404."""
    if path.startswith("api/"):
        return None  # a mistyped API address is an error, not a page
    root = site.resolve()
    wanted = (root / path).resolve()
    if path and wanted.is_file() and wanted.is_relative_to(root):
        return wanted, FOREVER if path.startswith("assets/") else ALWAYS_ASK
    if "." in path.rsplit("/", 1)[-1]:
        return None  # a file that is not there, such as an old script: say so rather than send a page
    return root / "index.html", ALWAYS_ASK


def serve_site(app: FastAPI, site: Path | None) -> bool:
    """Serves the built site from `site` if there is one. Returns whether it does."""
    if site is None or not (site / "index.html").is_file():
        return False

    @app.get("/{path:path}", include_in_schema=False)
    def page(path: str) -> FileResponse:
        found = find(site, path)
        if found is None:
            raise HTTPException(status_code=404, detail="There is nothing at this address.")
        file, caching = found
        return FileResponse(file, headers={"Cache-Control": caching})

    return True
