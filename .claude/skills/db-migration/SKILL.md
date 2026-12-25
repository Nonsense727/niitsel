---
name: db-migration
description: Create a reviewed Alembic migration for any change to a table, column, constraint, index or vector field.
argument-hint: "[what changes and why]"
---

# Database migration

Change: $ARGUMENTS

1. Read `.claude/rules/db.md`. Stop and ask the owner if the change would store anything about a visitor's answers or results.
2. If the change deletes or rewrites data, stop and show the user what would be lost.
3. Change the SQLAlchemy model.
4. Generate: `uv run --directory apps/api alembic revision --autogenerate -m "<short name>"`.
5. Read the file line by line. Autogenerate misses or gets wrong: renamed columns, CHECK constraints, partial indexes, server defaults, extensions.
6. Write a real `downgrade`. If it cannot restore data, say so in the docstring.
7. For a table with rows: add the column as nullable, fill it, then set NOT NULL.
8. Test on the local database: `make migrate`, then
   `uv run --directory apps/api alembic downgrade -1`, then `make migrate` and `make seed` again.
9. `uv run --directory apps/api alembic check` must report no difference.
10. Run `make check`.

Never edit a migration that is on `main`; write a new one. Never run a migration against Neon: the user runs `make migrate-prod`.

Report: the SQL in short, whether the downgrade was tested, and how the tables now differ from the ERD of the thesis, so that the owner can update it.
