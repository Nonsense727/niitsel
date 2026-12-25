"""Queries that more than one module needs."""

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from niitsel.core.errors import ApiError
from niitsel.db.models import Question, QuestionnaireVersion


def published_questionnaire(session: Session) -> QuestionnaireVersion:
    """The one published version with its questions, in order, and their topics."""
    version = session.scalar(
        select(QuestionnaireVersion)
        .where(QuestionnaireVersion.status == "published")
        .options(selectinload(QuestionnaireVersion.questions).options(joinedload(Question.topic)))
    )
    if version is None:
        raise ApiError(503, "no_questionnaire", "No questionnaire is published.")
    return version
