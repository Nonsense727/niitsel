"""Migrations run with the direct database address, never through the pooler."""

from alembic import context
from sqlalchemy import create_engine, pool

from niitsel.core.config import get_settings
from niitsel.db.models import Base  # importing the models registers the tables

with create_engine(get_settings().database_url, poolclass=pool.NullPool).connect() as connection:
    context.configure(
        connection=connection,
        target_metadata=Base.metadata,
        compare_type=True,
        compare_server_default=True,
        transaction_per_migration=True,
    )
    with context.begin_transaction():
        context.run_migrations()
