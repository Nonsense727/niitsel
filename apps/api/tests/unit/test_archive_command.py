"""`make archive-plan` and `make archive`."""

from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from typer.testing import CliRunner, Result

from local_web import LocalWeb, local_web
from niitsel.cli import cli
from niitsel.core.config import get_settings
from niitsel.modules.collection.repository import Archive
from niitsel.modules.collection.schemas import Visit
from niitsel.modules.collection.service import collect

LIST = """
sources:
  - code: commission
    name: Жишээ хороо
    publisher: official
    addresses: [https://commission.example.org/first.pdf]
"""


@pytest.fixture
def folder(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Path]:
    monkeypatch.setenv("ARCHIVE_DIR", str(tmp_path))
    get_settings.cache_clear()
    (tmp_path / "sources.yaml").write_text(LIST, encoding="utf-8")
    yield tmp_path
    get_settings.cache_clear()


@pytest.fixture
def web(monkeypatch: pytest.MonkeyPatch) -> Iterator[LocalWeb]:
    with local_web() as web:
        monkeypatch.setattr("niitsel.cli.Fetcher", web.fetcher)
        web.page("commission.example.org/first.pdf", b"%PDF-", content_type="application/pdf")
        yield web


def command(*options: str) -> Result:
    return CliRunner().invoke(cli, ["archive", *options])


def test_a_dry_run_only_prints(folder: Path, web: LocalWeb) -> None:
    result = command("--dry-run")

    assert result.exit_code == 0
    assert "https://commission.example.org/first.pdf" in result.stdout
    assert web.requests == []
    assert [path.name for path in folder.iterdir()] == ["sources.yaml"]


def test_a_run_shows_progress_and_ends_with_the_report(folder: Path, web: LocalWeb) -> None:
    result = command()

    assert result.exit_code == 0
    assert "1/1 new https://commission.example.org/first.pdf" in result.stderr
    assert "1 addresses: 1 new," in result.stdout
    assert len(web.requests) == 2
    assert len(list(folder.glob("files/*/*.pdf"))) == 1


def test_a_second_run_at_the_same_time_asks_nobody(folder: Path, web: LocalWeb) -> None:
    with Archive(folder).locked():
        result = command()

    assert result.exit_code == 1
    assert "another run" in result.stderr
    assert web.requests == []


def test_a_run_that_is_stopped_still_reports(
    folder: Path, web: LocalWeb, monkeypatch: pytest.MonkeyPatch
) -> None:
    def stopped(*arguments: Any) -> Iterator[Visit]:
        yield from collect(*arguments)
        raise KeyboardInterrupt

    monkeypatch.setattr("niitsel.cli.collect", stopped)

    result = command()

    assert result.exit_code == 130
    assert "1 addresses: 1 new," in result.stdout
    assert len(web.requests) == 2
    assert len(list(folder.glob("records/*/*.json"))) == 1


@pytest.mark.usefixtures("web")
def test_a_mistake_is_explained_without_a_traceback(folder: Path) -> None:
    (folder / "sources.yaml").unlink()

    for options in ([], ["--dry-run"]):
        result = command(*options)
        assert result.exit_code == 1
        assert "sources.yaml is missing" in result.stderr
        assert result.stdout == ""
