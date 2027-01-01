"""One run: ask for every address of the list, keep what is new, and say what happened."""

from collections import Counter
from collections.abc import Callable, Generator, Sequence
from datetime import UTC, datetime
from functools import partial
from html.parser import HTMLParser
from math import ceil
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

from niitsel.modules.collection.polite import (
    MAX_BYTES,
    MISSING,
    PAUSE,
    USER_AGENT,
    Answer,
    FailedError,
    Fetcher,
    RefusedError,
)
from niitsel.modules.collection.repository import Archive
from niitsel.modules.collection.schemas import Outcome, Source, Visit

LOCAL_TIME = ZoneInfo("Asia/Ulaanbaatar")
OUTCOMES: tuple[Outcome, ...] = ("new", "changed", "unchanged", "gone", "refused", "failed")
FEW_LETTERS = 200


def _utc_now() -> datetime:
    return datetime.now(UTC).replace(microsecond=0)


def collect(
    sources: Sequence[Source],
    archive: Archive,
    fetcher: Fetcher,
    now: Callable[[], datetime] = _utc_now,
) -> Generator[Visit]:
    """Every visit is on the disk before the next one starts, so a run can stop at any time."""
    newest = archive.newest_copies()
    for source in sources:
        for address in source.addresses:
            visit = _visit(source, address, newest.get(address), archive, fetcher, now)
            archive.record(visit)
            yield visit


def _visit(
    source: Source,
    address: str,
    last: Visit | None,
    archive: Archive,
    fetcher: Fetcher,
    now: Callable[[], datetime],
) -> Visit:
    visit = partial(Visit, source=source.code, address=address)
    known = last if last and archive.holds(last) else None
    try:
        answer = fetcher.fetch(address, known)
    except RefusedError as error:
        note = f"{error}; {_newest_copy(last, archive)}"
        return visit(visited_at=now(), outcome="refused", note=note)
    except FailedError as error:
        note = f"{error}; {_newest_copy(last, archive)}"
        return visit(visited_at=now(), outcome="failed", note=note)
    if known and answer.status == 304:
        update = {
            "source": source.code,
            "visited_at": now(),
            "outcome": "unchanged",
            "status": 304,
            "headers": known.headers | answer.headers,
        }
        return known.model_copy(update=update)
    visit = partial(
        visit,
        visited_at=now(),
        final_address=answer.final_address,
        status=answer.status,
        headers=answer.headers,
    )
    if answer.status in MISSING:
        note = f"HTTP {answer.status}; {_newest_copy(last, archive)}"
        return visit(outcome="gone" if last else "failed", note=note)
    sha256, file = archive.keep(answer.body, answer.type)
    outcome = "new" if last is None else "unchanged" if last.sha256 == sha256 else "changed"
    return visit(
        outcome=outcome,
        note=_doubt(answer),
        type=answer.type,
        size=len(answer.body),
        sha256=sha256,
        file=file,
    )


def _newest_copy(last: Visit | None, archive: Archive) -> str:
    if last is None:
        return "no copy"
    time = f"{last.visited_at.astimezone(LOCAL_TIME):%Y-%m-%d %H:%M}"
    if archive.holds(last):
        return f"newest copy {time}"
    return f"the copy of {time} is missing or damaged"


def _doubt(answer: Answer) -> str:
    """Why a person should open this copy, if there is a reason."""
    if answer.type == "application/pdf":
        if b"%PDF-" not in answer.body[:1024] or b"%%EOF" not in answer.body[-1024:]:
            return "does not look like a complete PDF: open it and check"
    elif "html" in answer.type and _count_letters(answer.body) < FEW_LETTERS:
        return "almost no text, probably built in the browser: save this page by hand"
    if not answer.length_known:
        return "the server did not say how long it is: check that the end is there"
    return ""


class _Letters(HTMLParser):
    """Counts the letters that a page shows before any script has run."""

    HIDDEN = frozenset({"script", "style", "noscript", "template"})

    def __init__(self) -> None:
        super().__init__()
        self.count = 0
        self._inside = 0

    def handle_starttag(self, tag: str, attrs: object) -> None:  # noqa: ARG002
        self._inside += tag in self.HIDDEN

    def handle_endtag(self, tag: str) -> None:
        self._inside -= self._inside > 0 and tag in self.HIDDEN

    def handle_data(self, data: str) -> None:
        if not self._inside:
            self.count += sum(map(str.isalpha, data))


def _count_letters(body: bytes) -> int:
    try:
        text = body.decode()
    except UnicodeDecodeError:
        text = body.decode("latin-1")  # wrong letters, but the right number of them
    letters = _Letters()
    letters.feed(text)
    return letters.count


def report(visits: Sequence[Visit]) -> str:
    """What is new, changed, gone, refused or failed. Of the unchanged only what needs a look."""
    lines = []
    for outcome in OUTCOMES:
        shown = [v for v in visits if v.outcome == outcome and (outcome != "unchanged" or v.note)]
        if shown:
            lines.append(f"{outcome} ({len(shown)})")
        for visit in shown:
            lines.append(f"  {visit.source}  {visit.address}")
            if visit.final_address not in ("", visit.address):
                lines.append(f"    leads to {visit.final_address}")
            if outcome in ("new", "changed"):
                lines.append(f"    {visit.file}, {visit.size:,} bytes")
            if visit.note:
                lines.append(f"    {visit.note}")
    times = Counter(visit.outcome for visit in visits)
    counts = ", ".join(f"{times[outcome]} {outcome}" for outcome in OUTCOMES)
    return "\n".join([*lines, "", f"{len(visits)} addresses: {counts}"])


def plan(sources: Sequence[Source], archive: Archive) -> str:
    """What a run would ask for. Sends nothing, so it cannot know what robots.txt forbids."""
    newest = archive.newest_copies()
    lines = ["Nothing is sent. A run would ask for:", ""]
    for source in sources:
        lines.append(f"{source.code}: {source.name} ({source.publisher})")
        lines += [f"  {a}  {_newest_copy(newest.get(a), archive)}" for a in source.addresses]
    addresses = [address for source in sources for address in source.addresses]
    hosts = {urlsplit(address).hostname for address in addresses}
    minutes = ceil(len(addresses) * sum(PAUSE) / 2 / 60)
    return "\n".join(
        [
            *lines,
            "",
            f"{len(addresses)} addresses on {len(hosts)} hosts, about {minutes} min",
            f"robots.txt first, then one request at a time, {PAUSE[0]:g} to {PAUSE[1]:g} s apart",
            f"web pages, PDF, Word, text and pictures up to {MAX_BYTES // 1_000_000} MB",
            f"user agent: {USER_AGENT}",
            f"copies go to {archive.folder}",
        ]
    )
