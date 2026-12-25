"""GET /api/v1/questionnaire"""

from fastapi import APIRouter

from niitsel.core.errors import ErrorBody
from niitsel.db.queries import published_questionnaire
from niitsel.db.session import Db
from niitsel.modules.questionnaire.schemas import Question, Questionnaire, Topic

router = APIRouter(prefix="/api/v1", tags=["questionnaire"])


@router.get("/questionnaire", operation_id="questionnaire", responses={503: {"model": ErrorBody}})
def questionnaire(session: Db) -> Questionnaire:
    """The published questions. The web app ships the same content as a static file."""
    version = published_questionnaire(session)
    topics = {question.topic.id: question.topic for question in version.questions}
    return Questionnaire(
        version=version.number,
        topics=[
            Topic(code=topic.code, name=topic.name)
            for topic in sorted(topics.values(), key=lambda topic: topic.sort_order)
        ],
        questions=[
            Question(code=question.code, topic=question.topic.code, text=question.text)
            for question in version.questions
        ],
    )
