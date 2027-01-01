"""The public repository holds only fictional people, and treats them equally."""

import re
from collections import defaultdict

from niitsel.seeds import DEMO_HOST, load_demo

demo = load_demo()


def test_names_are_letters_and_links_stay_on_the_example_domain() -> None:
    assert all(re.fullmatch(r"Нэр дэвшигч [А-Я]", c.name) for c in demo.people.candidates)
    assert all(re.fullmatch(r"Жишээ нам \d", p.name) for p in demo.people.parties)
    assert {source.base_url.host for source in demo.people.sources} == {DEMO_HOST}


def test_agreeing_never_favours_one_side_through_a_whole_topic() -> None:
    sides = defaultdict(set)
    for question in demo.questionnaire.questions:
        sides[question.topic].add(question.agreeing_means)

    assert all(len(values) > 1 for values in sides.values()), sides


def test_every_topic_has_the_same_number_of_questions() -> None:
    counts = defaultdict(int)
    for question in demo.questionnaire.questions:
        counts[question.topic] += 1

    assert set(counts.values()) == {3}


def test_landing_questions_differ_in_topic_and_do_not_lean_to_one_side() -> None:
    first_three = demo.questionnaire.questions[:3]
    sides = {question.agreeing_means for question in first_three}

    assert len({question.topic for question in first_three}) == 3
    assert sides & {"more_state", "more_limits"}
    assert sides & {"less_state", "fewer_limits"}


def test_every_answer_level_has_one_sentence() -> None:
    assert all(set(levels) == {-2, -1, 0, 1, 2} for levels in demo.quotes.values())
    for levels in demo.quotes.values():
        for quote in levels.values():
            assert re.fullmatch(r"[^.!?]+\.", quote), quote


def test_a_neutral_quote_is_a_view_and_not_a_postponed_answer() -> None:
    """Who has not answered yet has no stance: neutral counts in the match, a missing one not."""
    for levels in demo.quotes.values():
        assert not re.search(r"дараа|хүлээж|судалж|боломжгүй", levels[0]), levels[0]


def test_statements_carry_one_idea_without_negation() -> None:
    for question in demo.questionnaire.questions:
        assert question.text.endswith(" ёстой."), question.code
        assert not re.search(r"\b(биш|үгүй|болохгүй|ёсгүй)\b", question.text), question.code
        assert len(question.text) <= 120, question.code
