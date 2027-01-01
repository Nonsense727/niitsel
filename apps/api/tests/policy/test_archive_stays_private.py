"""Collected documents and the names of real people never enter this public repository."""

import re
from pathlib import Path
from urllib.parse import urlsplit

from niitsel.core.config import Settings
from niitsel.modules.collection.repository import load_sources

REPOSITORY = Path(__file__).resolve().parents[4]


def test_the_example_list_names_nobody_real() -> None:
    sources = load_sources(REPOSITORY / "data" / "sources.example.yaml")

    hosts = [urlsplit(address).hostname for source in sources for address in source.addresses]
    assert all(host and host.endswith(".example.org") for host in hosts), hosts
    assert {source.publisher for source in sources} == {"official", "party", "candidate"}
    invented = re.compile(r"Жишээ сонгуулийн байгууллага|Жишээ нам \d|Нэр дэвшигч [А-Я]")
    assert all(invented.fullmatch(source.name) for source in sources), sources


def test_the_archive_lies_outside_the_repository() -> None:
    folder = Path(Settings.model_fields["archive_dir"].default).expanduser()

    assert folder.is_absolute()
    assert not folder.resolve().is_relative_to(REPOSITORY)


def test_git_ignores_an_archive_that_lands_here_by_mistake() -> None:
    ignored = (REPOSITORY / ".gitignore").read_text(encoding="utf-8").splitlines()

    assert {"niitsel-archive/", "sources.yaml"} <= set(ignored)
