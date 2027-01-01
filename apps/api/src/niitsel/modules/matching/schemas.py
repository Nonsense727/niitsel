"""The match request and its answer.

The response never repeats the visitor's answers, and every candidate has the same fields.
"""

from datetime import date
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator
from pydantic_core import PydanticCustomError

from niitsel.modules.matching.calculator import Importance

type AnswerValue = Literal[-2, -1, 0, 1, 2]
type Code = Annotated[str, StringConstraints(pattern=r"^[a-z0-9-]{1,64}$")]


class Answer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: Code
    value: AnswerValue


class MatchRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    questionnaire_version: int
    answers: Annotated[list[Answer], Field(max_length=100)] = Field(
        description="Leave a skipped question out. Zero is an answer: neutral."
    )
    importance: Annotated[dict[Code, Importance], Field(max_length=30)] = Field(
        default={}, description="Topic code to importance. Normal when missing."
    )

    @model_validator(mode="after")
    def one_answer_per_question(self) -> Self:
        if len({answer.question for answer in self.answers}) != len(self.answers):
            raise PydanticCustomError("duplicate_question", "A question is answered twice.")
        return self


class Evidence(BaseModel):
    title: str
    source: str
    url: str
    published_on: date


class KnownStance(BaseModel):
    value: AnswerValue
    quote: str
    stated_on: date
    evidence: Evidence


class QuestionResult(BaseModel):
    question: str
    stance: KnownStance | None


class TopicResult(BaseModel):
    topic: str
    compared: int
    percent: str | None


class CandidateResult(BaseModel):
    code: str
    name: str
    party: str | None
    percent: str | None = Field(description="Rounded for display. Null: not enough information.")
    compared: int = Field(description="Questions that both sides answered")
    few_compared: bool
    topics: list[TopicResult]
    closest_topics: list[str] = Field(
        description="Every topic with the highest percentage. Empty when all topics are equal."
    )
    farthest_topics: list[str]
    missing_important_topics: list[str]
    questions: list[QuestionResult]


class MatchResponse(BaseModel):
    questionnaire_version: int
    status: Literal["ok", "insufficient_answers"]
    questions: int
    answered: int
    required: int
    candidates: list[CandidateResult] = Field(
        description="Closest first, equal ones by name, those without a percentage last."
    )
