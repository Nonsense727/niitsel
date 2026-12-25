"""Loads stances. No query here ever contains a visitor's answer."""

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session, joinedload

from niitsel.db.models import Candidate, Document, Question, Stance


def all_candidates(session: Session) -> list[Candidate]:
    return list(session.scalars(select(Candidate).options(joinedload(Candidate.party))))


def latest_stances(session: Session, version_id: int) -> list[Stance]:
    """The newest published stance of every candidate on every question of the version."""
    return list(
        session.scalars(
            select(Stance)
            .join(Stance.question)
            .where(Question.questionnaire_version_id == version_id, Stance.status == "published")
            .ext(distinct_on(Stance.candidate_id, Stance.question_id))
            .order_by(
                Stance.candidate_id,
                Stance.question_id,
                Stance.stated_on.desc(),
                Stance.id.desc(),
            )
            .options(joinedload(Stance.document).joinedload(Document.source))
        )
    )
