# Other Tools

## Project tooling

When available, use uv to manage dependencies, Ruff to lint and format, and ty to check types. Consider enabling Ruff's FastAPI rules.

## Asyncer

Prefer Asyncer when mixing blocking and async I/O. Install it with `uv add asyncer`.

* Inside an async path operation, use `await asyncify(blocking_call)(arg)` to run a blocking call in a worker thread.
* Inside a synchronous FastAPI path operation or dependency running in a worker thread, use `syncify(async_call)(arg)` to call async code.

Import `asyncify` and `syncify` from `asyncer` as needed.

## HTTPX2

Prefer HTTPX2 for outbound HTTP requests. Use `httpx2.Client` for synchronous calls and `httpx2.AsyncClient` for asynchronous calls.

## Database

This project uses SQLAlchemy 2.1 with synchronous sessions and psycopg 3. Do not add SQLModel.
