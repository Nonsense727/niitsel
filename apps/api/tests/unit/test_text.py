from niitsel.core.text import ALPHABET, mongolian_sort_key


def test_mongolian_letters_sort_in_their_own_order() -> None:
    names = ["Өлзий", "Пүрэв", "Очир", "Үүрээ", "Уянга", "Фёдор", "Нэр Б", "Нэр А"]

    assert sorted(names, key=mongolian_sort_key) == [
        "Нэр А", "Нэр Б", "Очир", "Өлзий", "Пүрэв", "Уянга", "Үүрээ", "Фёдор",
    ]  # fmt: skip


def test_alphabet_has_35_letters() -> None:
    assert len(set(ALPHABET)) == len(ALPHABET) == 35
