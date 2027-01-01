"""A whole run: ask for every address of the list, keep what is new, say what happened."""

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from local_web import LocalWeb, local_web
from niitsel.modules.collection.repository import Archive
from niitsel.modules.collection.schemas import Source, Visit
from niitsel.modules.collection.service import collect, plan, report

TEXT = "Хөтөлбөрийн эхний хуудас. " * 20
HTML = {"content_type": "text/html; charset=utf-8"}
PDF = {"content_type": "application/pdf"}
PROGRAMME = b"%PDF-1.7 first %%EOF"
PAGE = "https://commission.example.org/programme"
FILE = "https://party.example.org/first.pdf"


@pytest.fixture
def web() -> Iterator[LocalWeb]:
    with local_web() as web:
        web.page("commission.example.org/programme", TEXT, **HTML)
        dated = {"etag": '"v1"', "last_modified": "Mon, 18 Jan 2027 01:00:00 GMT", **PDF}
        web.page("party.example.org/first.pdf", PROGRAMME, **dated)
        yield web


@pytest.fixture
def archive(tmp_path: Path) -> Archive:
    return Archive(tmp_path / "archive")


SOURCES = [
    Source(code="commission", name="Жишээ хороо", publisher="official", addresses=[PAGE]),
    Source(code="party-1", name="Жишээ нам 1", publisher="party", addresses=[FILE]),
]


def run(
    web: LocalWeb, archive: Archive, day: int = 19, sources: list[Source] = SOURCES
) -> list[Visit]:
    start = datetime(2027, 1, day, tzinfo=UTC) - timedelta(seconds=web.clock.now())
    now = lambda: start + timedelta(seconds=int(web.clock.now()))  # noqa: E731
    return list(collect(sources, archive, web.fetcher(), now))


def one(address: str) -> list[Source]:
    return [Source(code="commission", name="Жишээ", publisher="official", addresses=[address])]


def files(archive: Archive) -> list[Path]:
    return [path for path in archive.folder.glob("files/*/*") if path.is_file()]


def test_a_first_run_keeps_everything_with_a_record(web: LocalWeb, archive: Archive) -> None:
    page, file = run(web, archive)

    assert (page.outcome, file.outcome) == ("new", "new")
    assert (archive.folder / page.file).read_bytes() == TEXT.encode()
    assert (archive.folder / file.file).read_bytes() == PROGRAMME
    assert archive.newest_copies() == {PAGE: page, FILE: file}
    assert file.source == "party-1"
    assert file.address == file.final_address == FILE
    assert (file.status, file.type, file.size) == (200, "application/pdf", 20)
    assert file.headers["etag"] == '"v1"'
    assert file.visited_at.date().isoformat() == "2027-01-19"


def test_an_unchanged_page_is_noted_but_not_stored_again(web: LocalWeb, archive: Archive) -> None:
    first = run(web, archive, day=19)
    second = run(web, archive, day=20)

    assert [visit.outcome for visit in second] == ["unchanged", "unchanged"]
    assert [visit.status for visit in second] == [200, 304]  # only the file has an ETag
    for before, after in zip(first, second, strict=True):
        assert (after.sha256, after.file) == (before.sha256, before.file)
        assert (after.type, after.size) == (before.type, before.size)
        assert after.visited_at > before.visited_at
    assert second[1].headers["etag"] == '"v1"'
    assert second[1].headers["last-modified"] == "Mon, 18 Jan 2027 01:00:00 GMT"
    assert len(files(archive)) == 2
    assert [visit.status for visit in run(web, archive, day=21)] == [200, 304]


def test_a_changed_page_is_a_new_version_beside_the_old_one(
    web: LocalWeb, archive: Archive
) -> None:
    first, _ = run(web, archive, day=19)
    web.page("commission.example.org/programme", TEXT + "Нэмэлт.", **HTML)

    second, _ = run(web, archive, day=20)

    assert second.outcome == "changed"
    assert (archive.folder / first.file).read_bytes() == TEXT.encode()
    assert (archive.folder / second.file).read_bytes() == (TEXT + "Нэмэлт.").encode()


def test_a_page_that_was_taken_down_is_gone_but_our_copy_stays(
    web: LocalWeb, archive: Archive
) -> None:
    first, _ = run(web, archive, day=19)
    web.page("commission.example.org/programme", "", 404)

    gone, _ = run(web, archive, day=20)

    assert (gone.outcome, gone.status) == ("gone", 404)
    assert gone.note == "HTTP 404; newest copy 2027-01-19 08:00"
    assert gone.sha256 == ""
    assert (archive.folder / first.file).exists()
    assert archive.newest_copies()[PAGE] == first


def test_a_page_that_never_existed_is_not_gone(web: LocalWeb, archive: Archive) -> None:
    [visit] = run(web, archive, sources=one("https://commission.example.org/typo"))

    assert (visit.outcome, visit.note) == ("failed", "HTTP 404; no copy")


def test_one_bad_address_does_not_stop_the_run(web: LocalWeb, archive: Archive) -> None:
    web.robots("commission.example.org", "User-agent: *\nDisallow: /")

    refused, kept = run(web, archive)

    assert refused.outcome == "refused"
    assert refused.note == "robots.txt of commission.example.org does not allow it; no copy"
    assert kept.outcome == "new"


def test_a_host_without_an_answer_has_failed(web: LocalWeb, archive: Archive) -> None:
    run(web, archive, day=19)
    web.missing_hosts.add("commission.example.org")

    failed, _ = run(web, archive, day=20)

    assert failed.outcome == "failed"
    assert failed.note.endswith("; newest copy 2027-01-19 08:00")


def test_the_same_document_at_two_addresses_is_stored_once(web: LocalWeb, archive: Archive) -> None:
    web.page("commission.example.org/copy.pdf", PROGRAMME, **PDF)
    sources = one("https://commission.example.org/copy.pdf") + SOURCES[1:]

    copy, file = run(web, archive, sources=sources)

    assert (copy.outcome, file.outcome) == ("new", "new")
    assert copy.file == file.file
    assert len(files(archive)) == 1
    assert len(archive.newest_copies()) == 2


def test_a_copy_that_was_lost_is_fetched_again(web: LocalWeb, archive: Archive) -> None:
    _, file = run(web, archive, day=19)
    (archive.folder / file.file).unlink()

    _, again = run(web, archive, day=20)

    assert (again.outcome, again.status) == ("unchanged", 200)
    assert (archive.folder / file.file).exists()


def test_a_redirect_is_kept_with_both_addresses(web: LocalWeb, archive: Archive) -> None:
    web.page("commission.example.org/", "", 302, location="/programme")

    [visit] = run(web, archive, sources=one("https://commission.example.org/"))

    assert (visit.address, visit.final_address) == ("https://commission.example.org/", PAGE)


@pytest.mark.parametrize(
    ("page", "empty"),
    [
        ('<title>Нам</title><div id="root"></div><script>const a = "' + TEXT + '"</script>', True),
        ("<style>" + TEXT + "</style><noscript>Please enable JavaScript</noscript>", True),
        ("<h1>Хөтөлбөр</h1><p>" + TEXT, False),
        (("<p>" + TEXT).encode("cp1251", "ignore"), False),
    ],
)
def test_an_empty_shell_is_pointed_out(
    web: LocalWeb, archive: Archive, page: str | bytes, empty: bool
) -> None:
    web.page("commission.example.org/programme", page, etag='"v1"', **HTML)

    for day in (19, 20):
        [visit] = run(web, archive, day, one(PAGE))
        assert visit.note.startswith("almost no text") == empty


@pytest.mark.parametrize("status", [404, 403, 500])
@pytest.mark.parametrize("damage", ["missing", "damaged"])
def test_a_lost_copy_is_not_called_a_copy(
    web: LocalWeb, archive: Archive, status: int, damage: str
) -> None:
    [first] = run(web, archive, day=19, sources=one(PAGE))
    file = archive.folder / first.file
    file.unlink()
    if damage == "damaged":
        file.write_bytes(b"half")
    web.page("commission.example.org/programme", "", status)

    assert f"  {PAGE}  the copy of 2027-01-19 08:00 is missing or damaged" in plan(
        one(PAGE), archive
    )
    [visit] = run(web, archive, day=20, sources=one(PAGE))

    assert visit.note.endswith("; the copy of 2027-01-19 08:00 is missing or damaged")


def test_a_source_may_get_another_code(web: LocalWeb, archive: Archive) -> None:
    run(web, archive, day=19, sources=SOURCES[1:])
    renamed = [SOURCES[1].model_copy(update={"code": "party-one"})]

    [visit] = run(web, archive, day=20, sources=renamed)

    assert (visit.outcome, visit.status, visit.source) == ("unchanged", 304, "party-one")
    assert len(list(archive.folder.glob("records/party-one/*.json"))) == 1


@pytest.mark.parametrize(
    "body",
    [b"%PDF-1.7 the end is missing", b"<b>Warning</b>: no such file", b"%PDF-1.7 " + b"x" * 5000],
)
def test_a_pdf_that_looks_incomplete_is_pointed_out(
    web: LocalWeb, archive: Archive, body: bytes
) -> None:
    web.page("party.example.org/first.pdf", body, **PDF)

    [visit] = run(web, archive, sources=SOURCES[1:])

    assert visit.outcome == "new"
    assert visit.note == "does not look like a complete PDF: open it and check"


def test_a_copy_of_unknown_length_is_pointed_out(web: LocalWeb, archive: Archive) -> None:
    web.page("commission.example.org/programme", TEXT, content_length="", **HTML)

    [visit] = run(web, archive, sources=one(PAGE))

    assert visit.outcome == "new"
    assert visit.note == "the server did not say how long it is: check that the end is there"


def test_an_interrupted_run_keeps_what_it_has(web: LocalWeb, archive: Archive) -> None:
    visits = collect(SOURCES, archive, web.fetcher(), lambda: datetime.now(UTC))
    first = next(visits)
    visits.close()

    assert archive.newest_copies() == {PAGE: first}


# what the owner reads


def test_the_report_names_everything_that_needs_a_look(web: LocalWeb, archive: Archive) -> None:
    web.page("commission.example.org/old", TEXT + "old", **HTML)
    web.page("commission.example.org/edited", TEXT + "one", **HTML)
    addresses = [
        f"https://commission.example.org/{name}" for name in ("old", "edited", "programme")
    ]
    sources = [SOURCES[0].model_copy(update={"addresses": addresses})]
    run(web, archive, day=19, sources=sources)
    web.page("commission.example.org/old", "", 410)
    web.page("commission.example.org/edited", TEXT + "two", **HTML)
    web.page("party.example.org/first.pdf", "", 403)

    visits = run(web, archive, day=20, sources=[*sources, SOURCES[1]])

    assert report(visits) == (
        "changed (1)\n"
        "  commission  https://commission.example.org/edited\n"
        f"    {visits[1].file}, 963 bytes\n"
        "gone (1)\n"
        "  commission  https://commission.example.org/old\n"
        "    HTTP 410; newest copy 2027-01-19 08:00\n"
        "refused (1)\n"
        "  party-1  https://party.example.org/first.pdf\n"
        "    HTTP 403, the server does not let us in; no copy\n"
        "\n"
        "4 addresses: 0 new, 1 changed, 1 unchanged, 1 gone, 1 refused, 0 failed"
    )


def test_the_report_says_where_a_redirect_ended(web: LocalWeb, archive: Archive) -> None:
    web.page("commission.example.org/", "", 302, location="/programme")

    text = report(run(web, archive, sources=one("https://commission.example.org/")))

    assert f"  commission  https://commission.example.org/\n    leads to {PAGE}\n" in text


def test_an_unchanged_shell_is_reported_every_time(web: LocalWeb, archive: Archive) -> None:
    web.page("commission.example.org/programme", "<div id=root></div>", **HTML)
    run(web, archive, day=19, sources=one(PAGE))

    text = report(run(web, archive, day=20, sources=one(PAGE)))

    assert "unchanged (1)" in text
    assert "almost no text" in text


def test_the_plan_asks_nobody(web: LocalWeb, archive: Archive) -> None:
    run(web, archive, day=19, sources=SOURCES[:1])
    asked = len(web.requests)

    text = plan(SOURCES, archive)

    assert len(web.requests) == asked
    assert "Nothing is sent" in text
    assert "commission: Жишээ хороо (official)" in text
    assert f"  {PAGE}  newest copy 2027-01-19 08:00" in text
    assert f"  {FILE}  no copy" in text
    assert "2 addresses on 2 hosts" in text
    assert "election-archiver/" in text
    assert str(archive.folder) in text
