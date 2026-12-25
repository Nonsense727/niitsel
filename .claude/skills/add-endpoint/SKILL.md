---
name: add-endpoint
description: Add or change an API endpoint end to end, from schema and tests to the generated web client. Use when a feature needs a new route or different data from the API.
argument-hint: "[METHOD /path] [purpose]"
---

# Add or change an endpoint

Request: $ARGUMENTS

1. Name the module and the use case. Stop and tell the user if the endpoint would show results of more than one visitor, store answers, or return a stance without its source.
2. If the schema must change, finish `/db-migration` first.
3. Write `schemas.py`: request with `extra="forbid"` and limits, response with explicit fields. Choose a short `operation_id`; it becomes the function name in the web client.
4. Write failing tests in `apps/api/tests`: success, invalid input, empty data, not found. Add a policy test if a rule in AGENTS.md applies.
5. Implement repository, then service, then a thin router. Register the router in `main.py`.
6. Run the new tests, then `make gen`. Read the diff of `openapi.json`: only the intended paths may change.
7. Use the generated client in the feature. Cover loading, empty and error states. Put the text in `messages/mn.json`.
8. Run `make check`.

Report: route, files changed, test results, and anything you could not verify.
Do not commit unless the user asked.
