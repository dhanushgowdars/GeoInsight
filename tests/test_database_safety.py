import pytest

from app.config.test_settings import DEFAULT_TEST_DATABASE_URL, resolve_test_database_url


def test_application_database_url_is_never_used(monkeypatch):
    monkeypatch.delenv("TEST_DATABASE_URL", raising=False)
    monkeypatch.setenv("DATABASE_URL", "postgresql://u:p@db.example/production")

    assert resolve_test_database_url() == DEFAULT_TEST_DATABASE_URL


def test_database_without_test_suffix_is_refused(monkeypatch):
    monkeypatch.setenv("TEST_DATABASE_URL", "postgresql://u:p@db.example/production")

    with pytest.raises(RuntimeError, match="Refusing to run tests"):
        resolve_test_database_url()


def test_explicit_test_database_is_accepted(monkeypatch):
    url = "postgresql://u:p@127.0.0.1:5432/anything_test"
    monkeypatch.setenv("TEST_DATABASE_URL", url)

    assert resolve_test_database_url() == url
