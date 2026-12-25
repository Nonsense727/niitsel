"""Shared by the API and policy tests."""

from collections.abc import Sequence
from typing import Any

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
FULL = [2, -1, 1, -1, 2, 0, 2, -2, 1, 1, -1, 2]


def body(
    values: Sequence[int | None] = FULL, version: int = 1, **importance: str
) -> dict[str, Any]:
    return {
        "questionnaire_version": version,
        "answers": [
            {"question": question, "value": value}
            for question, value in zip(ORDER, values, strict=True)
            if value is not None
        ],
        "importance": importance,
    }
