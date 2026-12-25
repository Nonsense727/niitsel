"""Writes the fictional demo data into the database. Safe to repeat."""

from sqlalchemy import delete, exists, func, select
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
    session.execute(
        insert(QuestionnaireVersion)
        .values(number=survey.version, status="published", published_at=func.now())
        .on_conflict_do_nothing(index_elements=[QuestionnaireVersion.number])
    )
    version_id = session.scalars(
        select(QuestionnaireVersion.id).where(QuestionnaireVersion.number == survey.version)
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

    session.execute(delete(Stance).where(Stance.candidate_id.in_(candidates.values())))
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
) -> dict[str, int]:
    """Inserts or updates by natural key and returns the last key column mapped to the row id."""
    statement = insert(table).values(rows)
    changed = {column: statement.excluded[column] for column in rows[0] if column not in key}
    columns = table.__table__.c
    statement = statement.on_conflict_do_update(
        index_elements=list(key), set_=changed or {key[-1]: statement.excluded[key[-1]]}
    ).returning(columns[key[-1]], columns["id"])
    return {row[0]: row[1] for row in session.execute(statement)}
