"""Mongolian text helpers."""

ALPHABET = "абвгдеёжзийклмноөпрстуүфхцчшщъыьэюя"
_ORDER = {letter: index for index, letter in enumerate(ALPHABET)}


def mongolian_sort_key(value: str) -> list[tuple[int, int | str]]:
    """Sorts Ө after О and Ү after У. Code points would put both after Я."""
    return [(1, _ORDER[c]) if c in _ORDER else (0, c) for c in value.casefold()]
