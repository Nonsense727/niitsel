"""MatchManager: turns answers into a comparable result for every candidate."""

from collections import defaultdict
from collections.abc import Mapping
from fractions import Fraction

from sqlalchemy.orm import Session

from niitsel.core.errors import ApiError
from niitsel.core.text import mongolian_sort_key
from niitsel.db.models import Candidate, Stance
from niitsel.db.queries import published_questionnaire
from niitsel.modules.matching import repository
from niitsel.modules.matching.calculator import (
    CandidateMatch,
    Importance,
    calculate_match,
    is_few,
    percent,
    percents,
    required_answers,
)
from niitsel.modules.matching.schemas import (
    CandidateResult,
    Evidence,
    KnownStance,
    MatchRequest,
    MatchResponse,
    QuestionResult,
    TopicResult,
)


class MatchManager:
    def __init__(self, session: Session) -> None:
        self._session = session

    def calculate_match(self, request: MatchRequest) -> MatchResponse:
        version = published_questionnaire(self._session)
        if request.questionnaire_version != version.number:
            raise ApiError(409, "questionnaire_changed", "The questionnaire has a newer version.")

        topic_of = {question.code: question.topic.code for question in version.questions}
        answers = {answer.question: answer.value for answer in request.answers}
        if not answers.keys() <= topic_of.keys():
            raise ApiError(422, "unknown_question", "An answer is for an unknown question.")
        if not request.importance.keys() <= set(topic_of.values()):
            raise ApiError(422, "unknown_topic", "An importance is for an unknown topic.")

        response = MatchResponse(
            questionnaire_version=version.number,
            status="ok",
            questions=len(topic_of),
            answered=len(answers),
            required=required_answers(len(topic_of)),
            candidates=[],
        )
        if response.answered < response.required:
            response.status = "insufficient_answers"
            return response

        code_of = {question.id: question.code for question in version.questions}
        stances: dict[int, dict[str, Stance]] = defaultdict(dict)
        for stance in repository.latest_stances(self._session, version.id):
            stances[stance.candidate_id][code_of[stance.question_id]] = stance

        matches = [
            (
                candidate,
                calculate_match(
                    topic_of,
                    answers,
                    {code: stance.value for code, stance in stances[candidate.id].items()},
                    request.importance,
                ),
            )
            for candidate in repository.all_candidates(self._session)
        ]
        scores = [match.score for _, match in matches if match.score is not None]
        shown = dict(zip(scores, percents(scores), strict=True))
        # By the number on the page and then by name, so that no hidden digit decides the order.
        matches.sort(
            key=lambda pair: (
                _descending(shown.get(pair[1].score)),
                mongolian_sort_key(pair[0].name),
            )
        )
        response.candidates = [
            _result(
                candidate,
                match,
                shown.get(match.score),
                topic_of,
                answers,
                stances[candidate.id],
                request.importance,
            )
            for candidate, match in matches
        ]
        return response


def _descending(shown_percent: str | None) -> tuple[bool, Fraction]:
    """Closest first; candidates without a percentage last."""
    return (shown_percent is None, -Fraction(shown_percent or 0))


def _result(
    candidate: Candidate,
    match: CandidateMatch,
    shown_percent: str | None,
    topic_of: Mapping[str, str],
    answers: Mapping[str, int],
    stances: Mapping[str, Stance],
    importance: Mapping[str, Importance],
) -> CandidateResult:
    shown = {code: percent(t.score) for code, t in match.topics.items() if t.score is not None}
    highest = max(shown.values(), key=int, default=None)
    lowest = min(shown.values(), key=int, default=None)
    answered_topics = {topic_of[question] for question in answers}
    return CandidateResult(
        code=candidate.code,
        name=candidate.name,
        party=candidate.party.name if candidate.party else None,
        percent=shown_percent,
        compared=match.compared,
        few_compared=is_few(match.compared, len(answers)),
        topics=[
            TopicResult(
                topic=code,
                compared=topic.compared,
                percent=shown.get(code),
            )
            for code, topic in match.topics.items()
        ],
        # Every topic with that percentage: naming one of several equal ones would be a preference.
        closest_topics=[c for c, value in shown.items() if value == highest != lowest],
        farthest_topics=[c for c, value in shown.items() if value == lowest != highest],
        missing_important_topics=[
            code
            for code, topic in match.topics.items()
            if topic.compared == 0
            and code in answered_topics
            and importance.get(code) == Importance.HIGH
        ],
        questions=[
            QuestionResult(question=code, stance=_known(stances.get(code))) for code in topic_of
        ],
    )


def _known(stance: Stance | None) -> KnownStance | None:
    if stance is None:
        return None
    return KnownStance.model_validate(
        {
            "value": stance.value,
            "quote": stance.quote,
            "stated_on": stance.stated_on,
            "evidence": Evidence(
                title=stance.document.title,
                source=stance.document.source.name,
                url=stance.document.url,
                published_on=stance.document.published_on,
            ),
        }
    )
