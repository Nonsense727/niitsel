"""The seed is the only way to change the questions of a deployed database."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from niitsel.db.seeding import seed
from niitsel.seeds import DemoData, load_demo

SIX = [
    "university-funding",
    "company-shares",
    "mining-consent",
    "elect-governors",
    "food-price-cap",
    "hospital-services",
]


def smaller(version: int) -> DemoData:
    """The demo data without its last question and its last candidate."""
    data = load_demo().model_dump()
    data["questionnaire"]["version"] = version
    gone = data["questionnaire"]["questions"].pop()["code"]
    data["people"]["candidates"].pop()
    for candidate in data["people"]["candidates"]:
        candidate["stances"].pop(gone, None)
    return DemoData.model_validate(data)


def sizes(client: TestClient, version: int) -> tuple[int, int]:
    result = client.post(
        "/api/v1/match",
        json={
            "questionnaire_version": version,
            "answers": [{"question": question, "value": 1} for question in SIX],
        },
    ).json()
    return result["questions"], len(result["candidates"])


def test_a_new_version_replaces_the_published_one(client: TestClient, db: Session) -> None:
    seed(db, smaller(version=2))
    db.expire_all()

    assert client.get("/api/v1/questionnaire").json()["version"] == 2
    assert sizes(client, version=2) == (11, 5)

    seed(db, load_demo())
    db.expire_all()

    assert client.get("/api/v1/questionnaire").json()["version"] == 1
    assert sizes(client, version=1) == (12, 6)


def test_what_left_the_seed_leaves_the_database(client: TestClient, db: Session) -> None:
    seed(db, smaller(version=1))
    db.expire_all()

    assert len(client.get("/api/v1/questionnaire").json()["questions"]) == 11
    assert sizes(client, version=1) == (11, 5)
