"""Every candidate is shown with the same fields, in the same order, with sources."""

import itertools
import random

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from helpers import ORDER, body
from niitsel.db.models import Candidate, Party


def candidates(client: TestClient, payload: dict) -> list[dict]:
    return client.post("/api/v1/match", json=payload).json()["candidates"]


def test_every_candidate_has_the_same_shape(client: TestClient) -> None:
    results = candidates(client, body())

    assert len(results) == 6
    assert len({tuple(result) for result in results}) == 1, "same fields, same order"
    assert len({tuple(t["topic"] for t in result["topics"]) for result in results}) == 1
    assert len({tuple(q["question"] for q in result["questions"]) for result in results}) == 1


def test_every_stance_has_a_quote_a_date_and_a_link(client: TestClient) -> None:
    stances = [
        question["stance"]
        for result in candidates(client, body())
        for question in result["questions"]
        if question["stance"]
    ]

    assert len(stances) == 53
    for stance in stances:
        assert stance["quote"]
        assert stance["stated_on"]
        assert stance["evidence"]["url"].startswith("https://example.org/niitsel-demo/")


def test_the_party_never_changes_a_score(client: TestClient, db: Session) -> None:
    before = {r["code"]: r["percent"] for r in candidates(client, body())}

    parties = list(db.scalars(select(Party.id)))
    for candidate, party in zip(
        db.scalars(select(Candidate)), itertools.cycle(reversed(parties)), strict=False
    ):
        candidate.party_id = party
    db.flush()
    db.expire_all()

    assert {r["code"]: r["percent"] for r in candidates(client, body())} == before


def test_equal_scores_are_ordered_by_name_only(client: TestClient, db: Session) -> None:
    for candidate in db.scalars(select(Candidate).where(Candidate.code == "candidate-a")):
        candidate.name = "Нэр дэвшигч Я"
    db.flush()
    db.expire_all()

    neutral = candidates(client, body([0] * 12))
    by_score: dict[str | None, list[str]] = {}
    for result in neutral:
        by_score.setdefault(result["percent"], []).append(result["name"])

    assert all(names == sorted(names) for names in by_score.values())


def test_candidates_who_look_equal_are_in_the_order_of_their_names(client: TestClient) -> None:
    """83/108 and 10/13 both show 76.9. The hidden difference may not decide the order."""
    values = dict.fromkeys(ORDER) | {
        "income-tax": 2,
        "food-price-cap": 1,
        "company-shares": 1,
        "child-benefit": 2,
        "livestock-tax": -2,
        "elect-governors": 0,
        "dual-mandate": 0,
        "district-seats": -1,
    }
    payload = body(list(values.values()), economy="high", governance="high", social="low")

    names = [c["name"] for c in candidates(client, payload) if c["percent"] == "76.9"]

    assert names == ["Нэр дэвшигч В", "Нэр дэвшигч Д"]


def test_the_order_follows_the_number_on_the_page(client: TestClient) -> None:
    """59.48 and 59.52: equal with one decimal, but the page shows 59 and 60."""
    values = [-1, 1, -1, 0, 0, 0, 0, None, -2, 1, -1, -2]
    payload = body(values, social="low", environment="high", governance="high")

    shown = [(c["name"], c["percent"]) for c in candidates(client, payload)]

    assert shown.index(("Нэр дэвшигч Г", "60")) < shown.index(("Нэр дэвшигч А", "59"))


def test_every_equally_close_topic_is_named(client: TestClient) -> None:
    # For the second visitor, candidate Д has two closest topics with 75%.
    second = body([1] * 7 + [None] + [1] * 4)
    for result in candidates(client, body()) + candidates(client, second):
        shown = {t["topic"]: int(t["percent"]) for t in result["topics"] if t["percent"]}
        differ = len(set(shown.values())) > 1
        extreme = {pick(shown.values()) if differ else None for pick in (min, max)}

        named = result["closest_topics"] + result["farthest_topics"]
        assert sorted(named) == sorted(topic for topic, value in shown.items() if value in extreme)


def test_the_same_answers_give_the_same_result(client: TestClient) -> None:
    payload = body()
    first = candidates(client, payload)
    shuffled = payload | {"answers": random.sample(payload["answers"], len(payload["answers"]))}

    assert candidates(client, payload) == first
    assert candidates(client, shuffled) == first
