"""Properties that must hold for any visitor and any candidate."""

from fractions import Fraction

from hypothesis import assume, given
from hypothesis import strategies as st

from niitsel.modules.matching.calculator import Importance, calculate_match

TOPIC_OF = {f"q{n}": f"t{n % 4}" for n in range(12)}
QUESTIONS = list(TOPIC_OF)

values = st.integers(-2, 2)
some_answers = st.dictionaries(st.sampled_from(QUESTIONS), values)
all_answers = st.fixed_dictionaries(dict.fromkeys(QUESTIONS, values))
importance = st.dictionaries(st.sampled_from(["t0", "t1", "t2", "t3"]), st.sampled_from(Importance))

type Values = dict[str, int]
type Levels = dict[str, Importance]


@given(some_answers, some_answers, importance)
def test_score_stays_between_zero_and_one(u: Values, c: Values, w: Levels) -> None:
    result = calculate_match(TOPIC_OF, u, c, w)

    assert result.score is None or 0 <= result.score <= 1
    assert result.compared == len(u.keys() & c.keys())


@given(all_answers, importance)
def test_identical_answers_are_a_full_match(u: Values, w: Levels) -> None:
    assert calculate_match(TOPIC_OF, u, u, w).score == 1


@given(all_answers, all_answers, importance)
def test_zero_only_for_the_two_opposite_ends(u: Values, c: Values, w: Levels) -> None:
    opposite = all({u[q], c[q]} == {-2, 2} for q in QUESTIONS)

    assert (calculate_match(TOPIC_OF, u, c, w).score == 0) == opposite


@given(some_answers, some_answers, importance)
def test_both_sides_are_treated_alike(u: Values, c: Values, w: Levels) -> None:
    score = calculate_match(TOPIC_OF, u, c, w).score

    assert calculate_match(TOPIC_OF, c, u, w).score == score
    mirrored = calculate_match(
        TOPIC_OF, {q: -v for q, v in u.items()}, {q: -v for q, v in c.items()}, w
    )
    assert mirrored.score == score


@given(all_answers, all_answers, importance, st.sampled_from(QUESTIONS))
def test_moving_closer_never_lowers_the_score(u: Values, c: Values, w: Levels, q: str) -> None:
    assume(u[q] != c[q])
    before = calculate_match(TOPIC_OF, u, c, w).score
    after = calculate_match(TOPIC_OF, u | {q: u[q] + (1 if c[q] > u[q] else -1)}, c, w).score

    assert before is not None
    assert after is not None
    assert after > before


@given(all_answers, all_answers, st.sampled_from(Importance))
def test_the_same_importance_everywhere_changes_nothing(
    u: Values, c: Values, level: Importance
) -> None:
    everywhere = dict.fromkeys(["t0", "t1", "t2", "t3"], level)

    assert (
        calculate_match(TOPIC_OF, u, c, everywhere).score
        == calculate_match(TOPIC_OF, u, c, {}).score
    )


@given(all_answers, all_answers, importance, st.sampled_from(QUESTIONS))
def test_a_skipped_question_and_an_unknown_stance_count_the_same(
    u: Values, c: Values, w: Levels, q: str
) -> None:
    def without(v: Values) -> Values:
        return {key: value for key, value in v.items() if key != q}

    assert (
        calculate_match(TOPIC_OF, without(u), c, w).score
        == calculate_match(TOPIC_OF, u, without(c), w).score
    )


def test_neutral_answers_never_fall_below_half() -> None:
    neutral = dict.fromkeys(QUESTIONS, 0)

    assert calculate_match(TOPIC_OF, neutral, dict.fromkeys(QUESTIONS, 2), {}).score == Fraction(
        1, 2
    )
