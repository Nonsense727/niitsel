"""An answer is a political opinion. It may not stay anywhere (docs/adr/0003)."""

import logging

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Connection, event, func, select

from helpers import FULL, ORDER, body
from niitsel.db.models import Base

MARKER = "marker-7319-opinion"
SENTENCE = "Marker 7319 opinion"  # not a valid code, so it takes another way through validation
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
        body() | {"importance": {SENTENCE: "high"}},
        body() | {SENTENCE: 1},
        body() | {"answers": [{"question": "income-tax", "value": 1, SENTENCE: 1}]},
    ]

    for payload in payloads:
        response = client.post("/api/v1/match", json=payload)
        assert response.status_code == 422
        assert MARKER not in response.text
        assert SENTENCE not in response.text
        assert response.headers["cache-control"] == "no-store"
    broken = client.post("/api/v1/match", content=f'{{"answers": "{MARKER}"')
    assert MARKER not in broken.text

    out, err = capfd.readouterr()
    assert MARKER not in caplog.text + out + err
    assert SENTENCE not in caplog.text + out + err


def test_an_accepted_answer_is_not_repeated_or_cached(
    client: TestClient, caplog: pytest.LogCaptureFixture, capfd: pytest.CaptureFixture[str]
) -> None:
    def names_a_question(text: str) -> bool:
        return any(question in text for question in ORDER)

    # Our own code logs nothing at all about a match, so the libraries are the only ones here.
    libraries = {"sqlalchemy", "httpx2", "httpcore2", "asyncio"}
    caplog.set_level(logging.DEBUG)

    for payload in (body(economy="high"), body([*FULL[:7], *[None] * 5])):
        response = client.post("/api/v1/match", json=payload)

        assert response.status_code == 200
        assert response.headers["cache-control"] == "no-store"
        assert "set-cookie" not in response.headers
        assert not names_a_question(str(response.headers))
        fields = {key for candidate in response.json()["candidates"] for key in candidate}
        assert not {name for name in fields if "answer" in name}

    out, err = capfd.readouterr()
    assert not names_a_question(caplog.text)
    assert {record.name.split(".")[0] for record in caplog.records} <= libraries
    assert out + err == ""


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


def test_the_docs_page_with_foreign_scripts_is_switched_off(client: TestClient) -> None:
    """Swagger UI runs scripts from a CDN. On the address of the site they could read answers."""
    assert client.get("/api/docs").status_code == 404
