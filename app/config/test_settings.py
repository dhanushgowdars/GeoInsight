"""Database settings for the PostGIS integration tests in ``tests/``.

The suite drops every table, so it must never inherit the application's
``DATABASE_URL`` or ``.env``. Only ``TEST_DATABASE_URL`` is honoured, and the
target database name has to end in ``_test``.
"""
import os

from sqlalchemy.engine import make_url

DEFAULT_TEST_DATABASE_URL = "postgresql://geouser:geopass@127.0.0.1:5433/geoasset_test"


def resolve_test_database_url() -> str:
    url = os.getenv("TEST_DATABASE_URL") or DEFAULT_TEST_DATABASE_URL
    name = make_url(url).database or ""
    if not name.endswith("_test"):
        raise RuntimeError(
            "Refusing to run tests: TEST_DATABASE_URL must name a database ending in "
            f"'_test' (got {name!r}). The test suite drops all tables."
        )
    return url
