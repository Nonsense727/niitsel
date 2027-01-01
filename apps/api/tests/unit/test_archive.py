"""The folder that keeps the evidence: each content once, one record for every visit."""

import hashlib
import json
from datetime import UTC, datetime
from pathlib import Path

import pytest

from niitsel.modules.collection.repository import Archive, ArchiveError
from niitsel.modules.collection.schemas import Visit

BODY = b"%PDF-1.7\r\n\x00\xff programme"
SHA256 = hashlib.sha256(BODY).hexdigest()


def visit(address: str = "https://example.org/a.pdf", day: int = 19, **facts: object) -> Visit:
    return Visit.model_validate(
        {
            "source": "commission",
            "address": address,
            "visited_at": datetime(2027, 1, day, 1, 30, 12, tzinfo=UTC),
            "outcome": "new",
        }
        | facts
    )


def stored(archive: Archive) -> list[str]:
    return sorted(
        str(path.relative_to(archive.folder))
        for path in archive.folder.rglob("*")
        if path.is_file() and not path.name.startswith(".")
    )


def test_bytes_lie_untouched_under_their_hash(tmp_path: Path) -> None:
    archive = Archive(tmp_path)

    sha256, file = archive.keep(BODY, "application/pdf")

    assert (sha256, file) == (SHA256, f"files/{SHA256[:2]}/{SHA256}.pdf")
    assert (tmp_path / file).read_bytes() == BODY


def test_the_same_content_is_stored_once(tmp_path: Path) -> None:
    archive = Archive(tmp_path)

    _, first = archive.keep(BODY, "application/pdf")
    written = (tmp_path / first).stat()
    _, second = archive.keep(BODY, "text/plain")

    assert second == first
    assert stored(archive) == [first]
    assert (tmp_path / first).stat() == written


def test_a_damaged_copy_is_replaced(tmp_path: Path) -> None:
    archive = Archive(tmp_path)
    _, file = archive.keep(BODY, "application/pdf")
    (tmp_path / file).chmod(0o644)
    (tmp_path / file).write_bytes(b"half")

    assert archive.keep(BODY, "application/pdf") == (SHA256, file)
    assert (tmp_path / file).read_bytes() == BODY


def test_nothing_in_the_archive_can_be_changed_by_accident(tmp_path: Path) -> None:
    archive = Archive(tmp_path)

    archive.keep(BODY, "application/pdf")
    archive.record(visit())

    for name in stored(archive):
        with pytest.raises(PermissionError):
            (tmp_path / name).open("ab")


def test_a_record_is_readable_by_people(tmp_path: Path) -> None:
    archive = Archive(tmp_path)

    archive.record(visit(note="Хөтөлбөр", status=200, headers={"etag": '"v1"'}))

    [name] = stored(archive)
    assert name.startswith("records/commission/2027-01-19T013012Z-")
    text = (tmp_path / name).read_text(encoding="utf-8")
    assert "Хөтөлбөр" in text
    assert json.loads(text)["visited_at"] == "2027-01-19T01:30:12Z"


def test_two_addresses_visited_in_one_second_have_two_records(tmp_path: Path) -> None:
    archive = Archive(tmp_path)

    archive.record(visit("https://example.org/a.pdf"))
    archive.record(visit("https://example.org/b.pdf"))

    assert len(stored(archive)) == 2


def test_the_newest_copy_of_an_address_is_found_again(tmp_path: Path) -> None:
    archive = Archive(tmp_path)
    _, file = archive.keep(BODY, "application/pdf")
    copy = {"sha256": SHA256, "file": file}
    archive.record(visit(day=21, outcome="gone", status=404))
    archive.record(visit(day=20, outcome="unchanged", **copy))
    archive.record(visit(day=19, outcome="new", **copy))
    archive.record(visit("https://example.org/b.pdf", outcome="refused"))

    newest = Archive(tmp_path).newest_copies()

    assert newest.keys() == {"https://example.org/a.pdf"}
    assert newest["https://example.org/a.pdf"].visited_at.day == 20


def test_the_time_decides_which_copy_is_newest_not_the_folder(tmp_path: Path) -> None:
    """A source may get another code, and then the records of an address lie in two folders."""
    archive = Archive(tmp_path)
    one, two = "https://example.org/a.pdf", "https://example.org/b.pdf"
    archive.record(visit(one, day=20, source="a", sha256=SHA256))
    archive.record(visit(one, day=19, source="z", sha256=SHA256))
    archive.record(visit(two, day=19, source="a", sha256=SHA256))
    archive.record(visit(two, day=20, source="z", sha256=SHA256))

    newest = archive.newest_copies()

    assert [newest[address].visited_at.day for address in (one, two)] == [20, 20]


def test_a_lost_or_damaged_file_is_not_a_copy(tmp_path: Path) -> None:
    archive = Archive(tmp_path)
    _, file = archive.keep(BODY, "application/pdf")
    record = visit(sha256=SHA256, file=file)

    assert archive.holds(record)
    (tmp_path / file).chmod(0o644)
    (tmp_path / file).write_bytes(b"half")
    assert not archive.holds(record)
    (tmp_path / file).unlink()
    assert not archive.holds(record)


def test_a_record_that_cannot_be_read_is_named(tmp_path: Path) -> None:
    broken = tmp_path / "records" / "commission" / "2027-01-19T013012Z-00000000.json"
    broken.parent.mkdir(parents=True)
    broken.write_text("{", encoding="utf-8")

    with pytest.raises(ArchiveError, match=broken.name):
        Archive(tmp_path).newest_copies()


def test_an_empty_archive_has_no_copies_and_creates_nothing(tmp_path: Path) -> None:
    folder = tmp_path / "archive"

    assert Archive(folder).newest_copies() == {}
    assert not folder.exists()


def test_only_one_run_at_a_time(tmp_path: Path) -> None:
    folder = tmp_path / "archive"

    with (
        Archive(folder).locked(),
        pytest.raises(ArchiveError, match="another run"),
        Archive(folder).locked(),
    ):
        pass
    with Archive(folder).locked():
        pass
    assert folder.stat().st_mode & 0o077 == 0  # closed to other users of the machine


@pytest.mark.parametrize("kind", ["repository", "worktree"])
def test_a_folder_inside_a_git_repository_is_refused(tmp_path: Path, kind: str) -> None:
    git = tmp_path / ".git"
    git.mkdir() if kind == "repository" else git.write_text("gitdir: elsewhere")
    (tmp_path / "data").mkdir()
    link = tmp_path.parent / f"{tmp_path.name}-link"
    link.symlink_to(tmp_path / "data")

    for folder in (tmp_path, tmp_path / "data" / "archive", link, link / "archive"):
        with pytest.raises(ArchiveError, match="git repository"):
            Archive(folder)
