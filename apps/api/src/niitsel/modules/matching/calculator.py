"""How close a visitor's answers are to one candidate's stances.

Pure and exact: no database, framework, clock or log. The rules, the reasons for them and the
worked numbers are in docs/methodology.md.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from enum import StrEnum
from fractions import Fraction
from math import floor

MAX_GAP = 4  # between -2 and +2
MIN_COVERAGE = Fraction(30, 100)  # of all questions
MIN_TOPICS = 2
FEW_COMPARED = Fraction(60, 100)  # of the visitor's answers


class Importance(StrEnum):
    LOW = "low"
    NORMAL = "normal"
    HIGH = "high"


WEIGHTS: Mapping[Importance, Fraction] = {
    Importance.LOW: Fraction(1, 2),
    Importance.NORMAL: Fraction(1),
    Importance.HIGH: Fraction(2),
}


@dataclass(frozen=True, slots=True)
class TopicMatch:
    compared: int
    score: Fraction | None


@dataclass(frozen=True, slots=True)
class CandidateMatch:
    compared: int
    score: Fraction | None
    """None when there is not enough information for a percentage."""
    topics: Mapping[str, TopicMatch]


def required_answers(questions: int) -> int:
    """At least half of the questions."""
    return (questions + 1) // 2


def calculate_match(
    topic_of: Mapping[str, str],
    answers: Mapping[str, int],
    stances: Mapping[str, int],
    importance: Mapping[str, Importance],
) -> CandidateMatch:
    """Compares the questions that both sides answered.

    `topic_of` lists every question with its topic. A skipped question is absent from `answers`
    and an unknown stance is absent from `stances`: neither is ever treated as zero.
    """
    gaps: dict[str, list[int]] = {topic: [] for topic in topic_of.values()}
    for question, topic in topic_of.items():
        if question in answers and question in stances:
            gaps[topic].append(abs(answers[question] - stances[question]))

    compared = sum(len(topic_gaps) for topic_gaps in gaps.values())
    topics_compared = sum(1 for topic_gaps in gaps.values() if topic_gaps)
    if compared < MIN_COVERAGE * len(topic_of) or topics_compared < MIN_TOPICS:
        unknown = {topic: TopicMatch(len(found), None) for topic, found in gaps.items()}
        return CandidateMatch(compared, None, unknown)

    weight = {topic: WEIGHTS[importance.get(topic, Importance.NORMAL)] for topic in gaps}
    distance = sum((weight[topic] * sum(found) for topic, found in gaps.items()), Fraction(0))
    possible = sum((weight[topic] * len(found) for topic, found in gaps.items()), Fraction(0))
    return CandidateMatch(
        compared,
        1 - distance / (MAX_GAP * possible),
        {
            topic: TopicMatch(
                len(found), 1 - Fraction(sum(found), MAX_GAP * len(found)) if found else None
            )
            for topic, found in gaps.items()
        },
    )


def is_few(compared: int, answered: int) -> bool:
    return compared < FEW_COMPARED * answered


def percent(score: Fraction, decimals: int = 0) -> str:
    """Rounds half up. Python's own round() would turn 62.5 into 62."""
    scaled = floor(score * 100 * 10**decimals + Fraction(1, 2))
    if decimals == 0:
        return str(scaled)
    whole, rest = divmod(scaled, 10**decimals)
    return f"{whole}.{rest:0{decimals}d}"


def percents(scores: list[Fraction]) -> list[str]:
    """Whole percents, with one decimal where different scores would look the same."""
    looks_like: dict[str, set[Fraction]] = {}
    for score in scores:
        looks_like.setdefault(percent(score), set()).add(score)
    return [percent(s, 1) if len(looks_like[percent(s)]) > 1 else percent(s) for s in scores]
