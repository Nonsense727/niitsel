---
paths:
  - "apps/api/src/**/*.py"
  - "apps/api/tests/**/*.py"
---

# API rules

- A module is `modules/<name>/{router,schemas,service,repository}.py`. Create a file only when it has content.
- Routes are plain `def` with a synchronous `Session` from the `Db` dependency. Declare parameters with `Annotated`.
- Request models forbid extra fields. Every route has a return type and an `operation_id`, which names the web client function.
- Prefix `/api/v1`, except `/api/health`, which never touches the database.
- Expected failures raise `ApiError` with a stable code. Never put visitor input into a message, log or exception.
- `POST /api/v1/match` stores nothing and logs nothing about its content. Send `Cache-Control: no-store`.
- `modules/matching/calculator.py` is pure and exact (`Fraction`). Rounding happens once, in the service.
- Stances are loaded with a fixed query and compared in Python, so that answers are never SQL parameters.
- Settings come from `core/config.py`. No `os.environ` elsewhere in `src`.
- Tests: `unit` has no database, `integration` uses real PostgreSQL, `policy` protects the rules in AGENTS.md.
  Never weaken a policy test to make it pass; ask the owner.
