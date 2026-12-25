"""Tests use a database of their own, next to the development one, and roll every change back."""

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import Connection, Engine, create_engine, make_url, text
from sqlalchemy.orm import Session

from niitsel.core.config import LOCAL_DATABASE_URL, get_settings

API_DIR = Path(__file__).resolve().parents[1]
TEST_URL = make_url(os.environ.get("DATABASE_URL", LOCAL_DATABASE_URL)).set(database="niitsel_test")
os.environ["DATABASE_URL"] = TEST_URL.render_as_string(hide_password=False)
get_settings.cache_clear()


@pytest.fixture(scope="session")
def alembic_config() -> Config:
    return Config(API_DIR / "alembic.ini")


@pytest.fixture(scope="session")
def engine(alembic_config: Config) -> Iterator[Engine]:
    from niitsel.db.seeding import seed
    from niitsel.seeds import load_demo

    admin = create_engine(TEST_URL.set(database="postgres"), isolation_level="AUTOCOMMIT")
    with admin.connect() as connection:
        connection.execute(text("drop database if exists niitsel_test with (force)"))
        connection.execute(text("create database niitsel_test"))
    admin.dispose()

    # Up, down and up again: every migration must really be reversible.
    command.upgrade(alembic_config, "head")
    command.downgrade(alembic_config, "base")
    command.upgrade(alembic_config, "head")

    test_engine = create_engine(TEST_URL)
    with Session(test_engine) as session, session.begin():
        seed(session, load_demo())
        seed(session, load_demo())  # must be repeatable
    yield test_engine
    test_engine.dispose()


@pytest.fixture
def connection(engine: Engine) -> Iterator[Connection]:
    with engine.connect() as open_connection:
        transaction = open_connection.begin()
        yield open_connection
        transaction.rollback()


@pytest.fixture
def db(connection: Connection) -> Iterator[Session]:
    with Session(connection, join_transaction_mode="create_savepoint") as session:
        yield session


@pytest.fixture
def client(db: Session) -> Iterator[object]:
    from fastapi.testclient import TestClient

    from niitsel.db.session import get_session
    from niitsel.main import app

    app.dependency_overrides[get_session] = lambda: db
    yield TestClient(app)
    app.dependency_overrides.clear()
