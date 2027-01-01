from datetime import date

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from helpers import FULL, body
from niitsel.db.models import Candidate, Document, Question, QuestionnaireVersion, Stance


def percents(result: dict) -> list[tuple[str, str | None]]:
    return [(c["name"], c["percent"]) for c in result["candidates"]]


def test_the_worked_example_from_the_database(client: TestClient) -> None:
    response = client.post("/api/v1/match", json=body())

    assert response.status_code == 200
    result = response.json()
    assert result["status"] == "ok"
    assert (result["questions"], result["answered"], result["required"]) == (12, 12, 6)
    assert percents(result) == [
        ("Нэр дэвшигч А", "90"),
        ("Нэр дэвшигч Г", "81"),
        ("Нэр дэвшигч В", "65"),
        ("Нэр дэвшигч Д", "40"),
        ("Нэр дэвшигч Б", "35"),
        ("Нэр дэвшигч Е", None),
    ]


def test_details_of_a_candidate_with_a_missing_topic(client: TestClient) -> None:
    result = client.post("/api/v1/match", json=body(environment="high")).json()
    d = next(c for c in result["candidates"] if c["code"] == "candidate-d")

    assert d["party"] == "Жишээ нам 4"
    assert d["compared"] == 9
    assert d["missing_important_topics"] == ["environment"]
    assert (d["closest_topics"], d["farthest_topics"]) == (["social"], ["economy", "governance"])
    assert {t["topic"]: t["percent"] for t in d["topics"]} == {
        "social": "92", "economy": "75", "environment": None, "governance": "75",
    }  # fmt: skip
    stance = next(q["stance"] for q in d["questions"] if q["question"] == "university-funding")
    assert stance == {
        "value": 1,
        "quote": "Сургалтын төлбөрийн дийлэнх хэсгийг төр хариуцах нь зөв.",
        "stated_on": "2026-11-20",
        "evidence": {
            "title": "Мөрийн хөтөлбөр",
            "source": "Жишээ мөрийн хөтөлбөрийн сан",
            "url": "https://example.org/niitsel-demo/programmes/candidate-d",
            "published_on": "2026-11-20",
        },
    }


def test_fewer_than_half_answered_gives_no_result(client: TestClient) -> None:
    result = client.post("/api/v1/match", json=body([1, 1, 1, 1, 1] + [None] * 7)).json()

    assert result["status"] == "insufficient_answers"
    assert (result["answered"], result["required"]) == (5, 6)
    assert result["candidates"] == []


def test_the_newest_published_stance_counts(client: TestClient, db: Session) -> None:
    candidate = db.scalars(select(Candidate).where(Candidate.code == "candidate-b")).one()
    question = db.scalars(select(Question).where(Question.code == "income-tax")).one()
    document = db.scalars(select(Document).limit(1)).one()

    def say(value: int, day: date, status: str) -> None:
        db.add(
            Stance(
                candidate_id=candidate.id,
                question_id=question.id,
                document_id=document.id,
                value=value,
                quote="Шинэ үг",
                status=status,
                stated_on=day,
            )
        )
        db.flush()

    def current() -> int:
        result = client.post("/api/v1/match", json=body()).json()
        b = next(c for c in result["candidates"] if c["code"] == "candidate-b")
        return next(q["stance"]["value"] for q in b["questions"] if q["question"] == "income-tax")

    assert current() == -2
    say(2, date(2027, 1, 10), "pending")
    assert current() == -2, "a stance that nobody reviewed must not count"
    say(1, date(2020, 1, 1), "published")
    assert current() == -2, "an older stance must not replace a newer one"
    say(1, date(2027, 1, 5), "published")
    assert current() == 1


def test_expected_failures_have_stable_codes(client: TestClient, db: Session) -> None:
    def code(payload: dict) -> tuple[int, str]:
        response = client.post("/api/v1/match", json=payload)
        return response.status_code, response.json()["code"]

    unknown = body()
    unknown["answers"] = [{"question": "no-such-question", "value": 1}]
    twice = body()
    twice["answers"] = [{"question": "income-tax", "value": 1}] * 2

    assert code(body(version=2)) == (409, "questionnaire_changed")
    assert code(unknown) == (422, "unknown_question")
    assert code(body(space="high")) == (422, "unknown_topic")
    assert code(twice) == (422, "invalid_request")
    assert code(body([3, *FULL[1:]])) == (422, "invalid_request")
    assert code(body() | {"visitor": "me"}) == (422, "invalid_request")

    assert client.get("/api/v1/nothing").json()["code"] == "not_found"
    # The size limit answers in plain text, before the API reads anything.
    assert client.post("/api/v1/match", content=b" " * 20_000).status_code == 413

    db.scalars(select(QuestionnaireVersion)).one().status = "archived"
    db.flush()
    assert code(body()) == (503, "no_questionnaire")
