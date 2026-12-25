"""The worked examples of docs/methodology.md, checked by hand."""

import json
from fractions import Fraction
from pathlib import Path

import pytest

from niitsel.modules.matching.calculator import (
    CandidateMatch,
    Importance,
    calculate_match,
    is_few,
    percent,
    percents,
    required_answers,
)
from niitsel.seeds import load_demo

ORDER = [
    "income-tax",
    "company-shares",
    "food-price-cap",
    "child-benefit",
    "university-funding",
    "hospital-services",
    "mining-consent",
    "coal-plant",
    "livestock-tax",
    "elect-governors",
    "dual-mandate",
    "district-seats",
]

WEB = Path(__file__).resolve().parents[3] / "web"

demo = load_demo()
TOPIC_OF = {question.code: question.topic for question in demo.questionnaire.questions}
STANCES = {
    person.code.removeprefix("candidate-"): {q: value for q, (value, _) in person.stances.items()}
    for person in demo.people.candidates
}


def answers(*values: int | None) -> dict[str, int]:
    return {q: value for q, value in zip(ORDER, values, strict=True) if value is not None}


def match(given: dict[str, int], **importance: str) -> dict[str, CandidateMatch]:
    levels = {topic: Importance(level) for topic, level in importance.items()}
    return {
        who: calculate_match(TOPIC_OF, given, stances, levels) for who, stances in STANCES.items()
    }


FULL = answers(2, -1, 1, -1, 2, 0, 2, -2, 1, 1, -1, 2)


def test_example_1_every_topic_equally_important() -> None:
    result = match(FULL)

    assert {who: m.score for who, m in result.items()} == {
        "a": Fraction(43, 48),
        "b": Fraction(17, 48),
        "c": Fraction(31, 48),
        "d": Fraction(29, 36),
        "e": Fraction(2, 5),
        "f": None,
    }
    assert {who: m.compared for who, m in result.items()} == {
        "a": 12, "b": 12, "c": 12, "d": 9, "e": 5, "f": 3,
    }  # fmt: skip


def test_example_2_importance_changes_the_result() -> None:
    result = match(FULL, economy="high", environment="high", governance="low")

    assert {who: percent(m.score) if m.score else None for who, m in result.items()} == {
        "a": "90", "b": "26", "c": "63", "d": "80", "e": "45", "f": None,
    }  # fmt: skip


def test_example_3_skipped_questions_are_left_out() -> None:
    given = answers(-1, 1, None, 2, None, 1, None, -1, None, 0, None, 2)
    result = match(given)

    assert {who: (m.compared, m.score) for who, m in result.items()} == {
        "a": (7, Fraction(15, 28)),
        "b": (7, Fraction(9, 14)),
        "c": (7, Fraction(6, 7)),
        "d": (6, Fraction(7, 12)),
        "e": (4, Fraction(11, 16)),
        "f": (2, None),
    }
    assert is_few(result["e"].compared, len(given))
    assert not is_few(result["d"].compared, len(given))


def test_topic_scores_of_example_1() -> None:
    d = match(FULL)["d"].topics

    assert {topic: m.score for topic, m in d.items()} == {
        "economy": Fraction(3, 4),
        "social": Fraction(11, 12),
        "environment": None,
        "governance": Fraction(3, 4),
    }


def test_worked_example_of_the_website() -> None:
    """The page shows fixed numbers. They have to be the ones that this calculator gives."""
    example = json.loads((WEB / "src/content/example.json").read_text(encoding="utf-8"))
    rows = {row["question"]: row for row in example["rows"]}
    stances = STANCES[example["candidate"].removeprefix("candidate-")]
    given = {q: row["you"] for q, row in rows.items() if row["you"] is not None}
    topic_of = {q: TOPIC_OF[q] for q in rows}

    assert {q: row["them"] for q, row in rows.items()} == {q: stances.get(q) for q in rows}
    shown = {
        level.value: calculate_match(topic_of, given, stances, {example["topic"]: level}).score
        for level in Importance
    }
    assert {level: percent(score) for level, score in shown.items() if score} == example["totals"]


@pytest.mark.parametrize(("questions", "required"), [(12, 6), (11, 6), (25, 13), (1, 1)])
def test_half_of_the_questions_must_be_answered(questions: int, required: int) -> None:
    assert required_answers(questions) == required


def test_one_topic_is_not_enough_for_a_percentage() -> None:
    topic_of = {f"q{n}": "one" if n < 4 else "two" for n in range(8)}
    same = dict.fromkeys(["q0", "q1", "q2", "q3"], 1)

    result = calculate_match(topic_of, same, same, {})

    assert result.compared == 4
    assert result.score is None
    assert all(topic.score is None for topic in result.topics.values())


@pytest.mark.parametrize(
    ("score", "shown"),
    [
        (Fraction(5, 8), "63"),  # 62.5 rounds up, not to the even number
        (Fraction(1), "100"),
        (Fraction(0), "0"),
        (Fraction(43, 48), "90"),
    ],
)
def test_percent_rounds_half_up(score: Fraction, shown: str) -> None:
    assert percent(score) == shown


def test_different_scores_never_look_equal_by_rounding() -> None:
    assert percents([Fraction(626, 1000), Fraction(631, 1000), Fraction(1, 2)]) == [
        "62.6",
        "63.1",
        "50",
    ]
    assert percents([Fraction(1, 3), Fraction(1, 3)]) == ["33", "33"]
