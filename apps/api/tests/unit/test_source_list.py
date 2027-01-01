"""The list of sources is written by hand, so mistakes must be caught before anything is sent."""

from pathlib import Path

import pytest

from niitsel.modules.collection.repository import ArchiveError, load_sources
from niitsel.modules.collection.schemas import web_address

LIST = """
sources:
  - code: commission
    name: Example commission
    publisher: official
    addresses:
      - https://example.org/programmes
      - https://example.org/first.pdf
  - code: party-1
    name: Example party
    publisher: party
    addresses: [https://party.example.org/]
"""


def write(folder: Path, text: str) -> Path:
    path = folder / "sources.yaml"
    path.write_text(text, encoding="utf-8")
    return path


def test_a_list_keeps_its_order(tmp_path: Path) -> None:
    sources = load_sources(write(tmp_path, LIST))

    assert [(source.code, source.publisher) for source in sources] == [
        ("commission", "official"),
        ("party-1", "party"),
    ]
    assert sources[0].addresses == [
        "https://example.org/programmes",
        "https://example.org/first.pdf",
    ]


def test_an_address_gets_one_spelling() -> None:
    assert web_address("HTTPS://Example.ORG") == "https://example.org/"
    assert web_address("https://жишээ.мон/хөтөлбөр 1.pdf") == (
        "https://xn--f1ae2cuaa.xn--l1acc/%D1%85%D3%A9%D1%82%D3%A9%D0%BB%D0%B1%D3%A9%D1%80%201.pdf"
    )


@pytest.mark.parametrize(
    ("address", "reason"),
    [
        ("example.org/programmes", "http"),
        ("ftp://example.org/programme.pdf", "http"),
        ("https://name:word@example.org/", "password"),
        ("https://example.org/#programme", "#"),
        ("https://www.facebook.com/someone", "login"),
        ("https://x.com/someone", "login"),
    ],
)
def test_an_address_we_do_not_visit_is_refused(tmp_path: Path, address: str, reason: str) -> None:
    text = LIST.replace("https://example.org/first.pdf", address)

    with pytest.raises(ArchiveError, match=reason) as error:
        load_sources(write(tmp_path, text))

    assert "commission" in str(error.value)


def test_a_similar_name_is_not_a_login_site() -> None:
    assert web_address("https://notx.com/") == "https://notx.com/"


@pytest.mark.parametrize(
    ("before", "after", "reason"),
    [
        ("publisher: party", "publisher: news", "publisher"),
        ("code: party-1", "code: commission", "commission"),
        ("https://party.example.org/", "https://EXAMPLE.org/programmes", "twice"),
        ("code: party-1", "code: ../party", "code"),
        ("sources:", "source:", "sources"),
        ("  - code: commission", "  - code: [", "sources.yaml"),
    ],
)
def test_a_mistake_in_the_list_is_named(
    tmp_path: Path, before: str, after: str, reason: str
) -> None:
    with pytest.raises(ArchiveError, match=reason):
        load_sources(write(tmp_path, LIST.replace(before, after)))


def test_a_missing_list_says_where_it_belongs(tmp_path: Path) -> None:
    with pytest.raises(ArchiveError, match=r"sources\.example\.yaml"):
        load_sources(tmp_path / "sources.yaml")
