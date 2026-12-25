---
paths:
  - "apps/api/alembic/**"
  - "apps/api/src/niitsel/db/**"
  - "apps/api/src/niitsel/modules/**/repository.py"
---

# Database rules

- PostgreSQL 18. Schema changes only through `/db-migration`. A table arrives with the feature that needs it.
- Models use `Mapped[...]` and `mapped_column`. Tables plural, names lowercase snake_case.
- Keys: `bigint generated always as identity`. Time: `timestamptz`. Text: `text`, with a CHECK for a closed list.
- Constraints and indexes get their names from the naming convention in `db/base.py`.
- Index every foreign key. In a composite index the equality columns come first.
- A stance row is never changed except its `status`; a new stance is a new row. `document_id`, `quote` and `stated_on` are NOT NULL.
- The app runs on Neon's pooled address (transaction mode): no session state, session advisory lock, LISTEN or temporary table.
- One query for a list and its relations. No query in a loop.
- No table, column or index about a visitor's answers or results without a new ADR.
- The seed can run twice and contains only fictional names.
