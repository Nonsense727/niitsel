"""What a visitor needs to fill in the questionnaire."""

from pydantic import BaseModel, Field


class Topic(BaseModel):
    code: str
    name: str


class Question(BaseModel):
    code: str
    topic: str = Field(description="Code of the topic")
    text: str = Field(description="One statement to agree or disagree with")


class Questionnaire(BaseModel):
    version: int
    topics: list[Topic]
    questions: list[Question] = Field(description="In the order they are asked")
