"""No endpoint and no table can turn visitors' results into a poll (docs/legal.md)."""

import re

from fastapi.routing import iter_route_contexts
from fastapi.testclient import TestClient
from sqlalchemy import Engine, inspect

from helpers import FULL, body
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
    """A new path or method must be added here on purpose, after `/legal-check`.

    Reads the routes and not the contract, because a route can be left out of the contract.
    """
    assert {(c.path, *sorted(c.methods or ())) for c in iter_route_contexts(app.routes)} == {
        ("/api/openapi.json", "GET", "HEAD"),
        ("/api/health", "GET"),
        ("/api/v1/questionnaire", "GET"),
        ("/api/v1/match", "POST"),
    }


def test_no_response_changes_after_another_visitor(client: TestClient) -> None:
    """A counter would show here, wherever it hides."""

    def responses() -> list[object]:
        addresses = ("/api/openapi.json", "/api/health", "/api/v1/questionnaire")
        return [client.get(address).json() for address in addresses] + [
            client.post("/api/v1/match", json=body()).json()
        ]

    before = responses()
    client.post("/api/v1/match", json=body([-value for value in FULL], economy="high"))

    assert responses() == before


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
