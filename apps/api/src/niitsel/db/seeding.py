"""Writes the fictional demo data into the database. Safe to repeat."""

from typing import Any

from sqlalchemy import delete, exists, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from niitsel.db.models import (
    Base,
    Candidate,
    Document,
    Party,
    Question,
    QuestionnaireVersion,
    Source,
    Stance,
    Topic,
)
from niitsel.seeds import DemoData


def seed(session: Session, demo: DemoData) -> None:
    if session.scalar(select(exists().where(Candidate.is_demo.is_(False)))):
        raise RuntimeError("refusing to mix demo data with real candidates")

    survey, people = demo.questionnaire, demo.people
    # Only one version may be published, so another one steps back first.
    session.execute(
        update(QuestionnaireVersion)
        .where(
            QuestionnaireVersion.status == "published",
            QuestionnaireVersion.number != survey.version,
        )
        .values(status="archived")
    )
    version = insert(QuestionnaireVersion).values(
        number=survey.version, status="published", published_at=func.now()
    )
    # Seeding the same version again does not change the day it was published.
    first_day = func.coalesce(QuestionnaireVersion.published_at, version.excluded.published_at)
    version_id = session.scalars(
        version.on_conflict_do_update(
            index_elements=["number"], set_={"status": "published", "published_at": first_day}
        ).returning(QuestionnaireVersion.id)
    ).one()
    topics = _upsert(
        session,
        Topic,
        [
            {"code": topic.code, "name": topic.name, "sort_order": order}
            for order, topic in enumerate(survey.topics, 1)
        ],
    )
    questions = _upsert(
        session,
        Question,
        [
            {
                "questionnaire_version_id": version_id,
                "topic_id": topics[question.topic],
                "code": question.code,
                "text": question.text,
                "sort_order": order,
            }
            for order, question in enumerate(survey.questions, 1)
        ],
        key=("questionnaire_version_id", "code"),
    )
    parties = _upsert(session, Party, [party.model_dump() for party in people.parties])
    sources = _upsert(
        session, Source, [source.model_dump(mode="json") for source in people.sources]
    )
    candidates = _upsert(
        session,
        Candidate,
        [
            {
                "code": person.code,
                "name": person.name,
                "party_id": parties[person.party] if person.party else None,
                "is_demo": True,
            }
            for person in people.candidates
        ],
    )

    # What left the seed files leaves the database too. Otherwise the API would still serve it
    # under the same version number as the static pages, which no longer have it.
    demo_candidates = select(Candidate.id).where(Candidate.is_demo)
    session.execute(delete(Stance).where(Stance.candidate_id.in_(demo_candidates)))
    session.execute(
        delete(Question).where(
            Question.questionnaire_version_id == version_id, Question.code.not_in(list(questions))
        )
    )
    session.execute(
        delete(Candidate).where(Candidate.is_demo, Candidate.code.not_in(list(candidates)))
    )
    base_url = {source.code: str(source.base_url) for source in people.sources}
    for person in people.candidates:
        documents = _upsert(
            session,
            Document,
            [
                {
                    "source_id": sources[document.source],
                    "url": f"{base_url[document.source]}/{person.code}",
                    "title": document.title,
                    "published_on": document.published_on,
                }
                for document in person.documents.values()
            ],
            key=("url",),
        )
        session.add_all(
            Stance(
                candidate_id=candidates[person.code],
                question_id=questions[question],
                document_id=documents[f"{base_url[person.documents[key].source]}/{person.code}"],
                value=value,
                quote=demo.quotes[question][value],
                status="published",
                stated_on=person.documents[key].published_on,
            )
            for question, (value, key) in person.stances.items()
        )


def _upsert(
    session: Session,
    table: type[Base],
    rows: list[dict[str, object]],
    key: tuple[str, ...] = ("code",),
) -> dict[Any, int]:
    """Inserts or updates by natural key and returns the last key column mapped to the row id."""
    statement = insert(table).values(rows)
    changed = {column: statement.excluded[column] for column in rows[0] if column not in key}
    columns = table.__table__.c
    statement = statement.on_conflict_do_update(
        index_elements=list(key), set_=changed or {key[-1]: statement.excluded[key[-1]]}
    ).returning(columns[key[-1]], columns["id"])
    return {row[0]: row[1] for row in session.execute(statement)}
