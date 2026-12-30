"""No endpoint and no table can turn visitors' results into a poll (docs/legal.md)."""

import re

from fastapi.routing import iter_route_contexts
from sqlalchemy import Engine, inspect

from niitsel.main import app

TABLES = {
    "alembic_version",
    "candidates",
    "documents",
    "parties",
    "questionnaire_versions",
    "questions",
    "sources",
    "stances",
    "topics",
}


def test_every_endpoint_is_known() -> None:
    """A new path must be added here on purpose, after `/legal-check`.

    Reads the routes and not the contract, because a route can be left out of the contract.
    """
    assert {context.path for context in iter_route_contexts(app.routes)} == {
        "/api/openapi.json",
        "/api/health",
        "/api/v1/questionnaire",
        "/api/v1/match",
    }


def test_no_response_field_sounds_like_a_statistic() -> None:
    fields = {
        name
        for schema in app.openapi()["components"]["schemas"].values()
        for name in schema.get("properties", {})
    }

    suspicious = re.compile(r"average|mean|median|popular|total|visitors|users|votes|rank|trend")
    assert not {name for name in fields if suspicious.search(name)}


def test_there_is_no_table_for_visitors(engine: Engine) -> None:
    schema = inspect(engine)

    assert set(schema.get_table_names()) == TABLES
    columns = {c["name"] for table in TABLES for c in schema.get_columns(table)}
    assert not columns & {"answer", "answers", "result", "score", "session", "ip", "user_id"}
