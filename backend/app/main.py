"""The server uvicorn runs: `uvicorn app.main:app`. Tests build their own with create_app().

On a laptop, settings may be kept in backend/.env (one KEY=value a line). A value
already set in the environment wins, so a host's own settings are never overridden.
"""

import os
from pathlib import Path

from .server import create_app

_local = Path(__file__).resolve().parent.parent / ".env"
if _local.is_file():
    for _line in _local.read_text(encoding="utf-8").splitlines():
        _key, _sep, _value = _line.partition("=")
        if _sep and _key.strip() and not _key.lstrip().startswith("#"):
            os.environ.setdefault(_key.strip(), _value.strip())

app = create_app()
