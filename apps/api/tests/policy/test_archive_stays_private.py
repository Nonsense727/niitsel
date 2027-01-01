"""Collected documents and the names of real people never enter this public repository."""

from pathlib import Path
from urllib.parse import urlsplit

from niitsel.modules.collection.repository import load_sources

REPOSITORY = Path(__file__).resolve().parents[4]


def test_the_example_list_names_nobody_real() -> None:
    sources = load_sources(REPOSITORY / "data" / "sources.example.yaml")

    hosts = [urlsplit(address).hostname for source in sources for address in source.addresses]
    assert all(host and host.endswith(".example.org") for host in hosts), hosts
    assert {source.publisher for source in sources} == {"official", "party", "candidate"}
