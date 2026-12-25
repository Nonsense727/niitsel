"""Database sessions."""

from collections.abc import Iterator
from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import NullPool

from niitsel.core.config import get_settings


@lru_cache
def get_engine() -> Engine:
    """Neon already pools connections, and a serverless instance may sleep on an idle one."""
    return create_engine(
        get_settings().database_url,
        poolclass=NullPool,
        # PgBouncer in transaction mode: do not rely on server-side prepared statements.
        # Ten seconds cover the moment when Neon wakes up.
        connect_args={"prepare_threshold": None, "connect_timeout": 10},
    )


def get_session() -> Iterator[Session]:
    with Session(get_engine(), expire_on_commit=False) as session:
        yield session


Db = Annotated[Session, Depends(get_session)]
