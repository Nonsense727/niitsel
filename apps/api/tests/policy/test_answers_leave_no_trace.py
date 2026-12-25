"""An answer is a political opinion. It may not stay anywhere (docs/adr/0003)."""

import logging

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Connection, event, func, select

from helpers import FULL, body
from niitsel.db.models import Base

MARKER = "marker-7319-opinion"
OPPOSITE = [-value for value in FULL]


def test_a_rejected_answer_is_not_repeated(
    client: TestClient, caplog: pytest.LogCaptureFixture, capfd: pytest.CaptureFixture[str]
) -> None:
    caplog.set_level(logging.DEBUG)
    payloads = [
        body() | {"answers": [{"question": "income-tax", "value": MARKER}]},
        body() | {"answers": [{"question": MARKER, "value": 1}]},
        body() | {"note": MARKER},
        body() | {"importance": {"economy": MARKER}},
        body() | {"importance": {MARKER: "high"}},
    ]

    for payload in payloads:
        response = client.post("/api/v1/match", json=payload)
        assert response.status_code == 422
        assert MARKER not in response.text
        assert response.headers["cache-control"] == "no-store"
    broken = client.post("/api/v1/match", content=f'{{"answers": "{MARKER}"')
    assert MARKER not in broken.text

    out, err = capfd.readouterr()
    assert MARKER not in caplog.text + out + err


def test_an_accepted_answer_is_not_repeated_or_cached(client: TestClient) -> None:
    response = client.post("/api/v1/match", json=body())

    assert response.headers["cache-control"] == "no-store"
    assert "set-cookie" not in response.headers
    fields = {key for candidate in response.json()["candidates"] for key in candidate}
    assert not {name for name in fields if "answer" in name}


def test_queries_do_not_depend_on_the_answers(client: TestClient, connection: Connection) -> None:
    seen: list[tuple[str, str]] = []

    def record(_c: object, _cur: object, sql: str, parameters: object, *_: object) -> None:
        if not sql.startswith(("SAVEPOINT", "RELEASE")):
            seen.append((sql, repr(parameters)))

    event.listen(connection, "before_cursor_execute", record)
    client.post("/api/v1/match", json=body(FULL))
    first, seen = seen[:], []
    event.remove(connection, "before_cursor_execute", record)

    def record_again(_c: object, _cur: object, sql: str, parameters: object, *_: object) -> None:
        if not sql.startswith(("SAVEPOINT", "RELEASE")):
            seen.append((sql, repr(parameters)))

    event.listen(connection, "before_cursor_execute", record_again)
    client.post("/api/v1/match", json=body(OPPOSITE, economy="high"))
    event.remove(connection, "before_cursor_execute", record_again)

    assert first
    assert all(sql.lstrip().upper().startswith("SELECT") for sql, _ in first)
    assert first == seen


def test_nothing_is_written(client: TestClient, connection: Connection) -> None:
    def rows() -> dict[str, int | None]:
        return {
            table.name: connection.scalar(select(func.count()).select_from(table))
            for table in Base.metadata.sorted_tables
        }

    before = rows()
    client.post("/api/v1/match", json=body())

    assert rows() == before
