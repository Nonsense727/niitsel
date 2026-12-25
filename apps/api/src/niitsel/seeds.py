"""The fictional demo data in data/seeds/demo, read and checked in one place."""

from datetime import date
from pathlib import Path
from typing import Literal, Self

import yaml
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, model_validator

DEMO_DIR = Path(__file__).resolve().parents[4] / "data" / "seeds" / "demo"
DEMO_HOST = "example.org"

type StanceValue = Literal[-2, -1, 0, 1, 2]
type AgreeingMeans = Literal[
    "more_state", "less_state", "more_limits", "fewer_limits", "change", "keep"
]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class SeedTopic(Strict):
    code: str
    name: str


class SeedQuestion(Strict):
    code: str
    topic: str
    text: str
    agreeing_means: AgreeingMeans


class SeedQuestionnaire(Strict):
    version: int
    topics: list[SeedTopic]
    questions: list[SeedQuestion]


class SeedParty(Strict):
    code: str
    name: str


class SeedSource(Strict):
    code: str
    name: str
    kind: Literal["programme", "interview"]
    base_url: HttpUrl


class SeedDocument(Strict):
    source: str
    title: str
    published_on: date


class SeedCandidate(Strict):
    code: str
    name: str
    party: str | None
    documents: dict[str, SeedDocument]
    stances: dict[str, tuple[StanceValue, str]]


class SeedCandidates(Strict):
    parties: list[SeedParty]
    sources: list[SeedSource]
    candidates: list[SeedCandidate]


class DemoData(Strict):
    questionnaire: SeedQuestionnaire
    people: SeedCandidates
    quotes: dict[str, dict[StanceValue, str]] = Field(description="question -> value -> sentence")

    @model_validator(mode="after")
    def references_exist(self) -> Self:
        topics = {topic.code for topic in self.questionnaire.topics}
        questions = {question.code for question in self.questionnaire.questions}
        parties = {party.code for party in self.people.parties}
        sources = {source.code for source in self.people.sources}
        problems = [
            f"question {question.code}: unknown topic {question.topic}"
            for question in self.questionnaire.questions
            if question.topic not in topics
        ]
        problems += [f"quotes are missing for {code}" for code in questions - self.quotes.keys()]
        for source in self.people.sources:
            if source.base_url.host != DEMO_HOST:
                problems.append(f"source {source.code}: demo links must stay on {DEMO_HOST}")
        for person in self.people.candidates:
            if person.party is not None and person.party not in parties:
                problems.append(f"{person.code}: unknown party {person.party}")
            for key, document in person.documents.items():
                if document.source not in sources:
                    problems.append(f"{person.code}: document {key} has an unknown source")
            for question, (_, document_key) in person.stances.items():
                if question not in questions:
                    problems.append(f"{person.code}: unknown question {question}")
                if document_key not in person.documents:
                    problems.append(f"{person.code}: {question} has no document {document_key}")
        if problems:
            raise ValueError("; ".join(problems))
        return self


def load_demo(directory: Path = DEMO_DIR) -> DemoData:
    def read(name: str) -> object:
        return yaml.safe_load((directory / name).read_text(encoding="utf-8"))

    return DemoData.model_validate(
        {
            "questionnaire": read("questionnaire.yaml"),
            "people": read("candidates.yaml"),
            "quotes": read("quotes.yaml"),
        }
    )
