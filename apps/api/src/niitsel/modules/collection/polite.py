"""Asks web servers for documents: one request at a time, with pauses, and only where it is allowed.

One polite client for every source, which stops at a block instead of working around it, is an idea
of the earlier project hack-the-system-backend (docs/adr/0009).
"""

import re
import ssl
import time
from collections.abc import Callable, Generator, Mapping
from contextlib import contextmanager
from dataclasses import dataclass, field
from http.client import HTTPConnection, HTTPException, HTTPResponse, HTTPSConnection
from ipaddress import ip_address
from math import ceil
from random import SystemRandom
from socket import gaierror
from urllib.parse import urldefrag, urljoin, urlsplit
from urllib.robotparser import RobotFileParser

import truststore

from niitsel.modules.collection.schemas import DOCUMENT_TYPES, Visit, web_address

ROBOT = "election-archiver"  # the name that a robots.txt can address
USER_AGENT = f"{ROBOT}/1.0 (student research, keeps dated copies of public election documents)"

PAUSE = (2.0, 5.0)  # seconds between two requests to one host
LONGEST_PAUSE = 60  # a robots.txt that asks for more is left to a person
MAX_REDIRECTS = 5
MAX_BYTES = 50_000_000
MAX_ROBOTS_BYTES = 500_000
SILENCE = 30  # seconds without a byte
DEADLINE = 600  # seconds for a whole document

REDIRECTS = {301, 302, 303, 307, 308}
MISSING = {404, 410}
BUSY = {429, 503}
KEPT_HEADERS = (
    "content-type",
    "content-length",
    "content-language",
    "content-disposition",
    "date",
    "etag",
    "last-modified",
)
COMPRESSIONS = {"br", "compress", "deflate", "gzip", "x-compress", "x-gzip", "zstd"}
PDF_START = b"%PDF-"
DECIMAL_DELAY = re.compile(r"(?im)^(\s*crawl-delay\s*:\s*)(\d+\.\d+)")

_random = SystemRandom()


class RefusedError(Exception):
    """We may not take this, or do not want to. Another run would end the same way."""


class FailedError(Exception):
    """It did not work this time. Another run may help."""


@dataclass(frozen=True)
class Answer:
    final_address: str
    status: int
    headers: dict[str, str] = field(default_factory=dict)
    type: str = ""
    body: bytes = b""
    length_known: bool = True  # if not, nobody can tell a whole document from a cut one


def connect(scheme: str, host: str, port: int | None) -> HTTPConnection:
    """Connect to a public server. A redirect must never lead to this machine or its network."""
    if scheme == "https":
        # The operating system judges the certificate, as it does for a browser (docs/adr/0009).
        context = truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        connection = HTTPSConnection(host, port, timeout=SILENCE, context=context)
    else:
        connection = HTTPConnection(host, port, timeout=SILENCE)
    try:
        connection.connect()
        if not ip_address(connection.sock.getpeername()[0]).is_global:
            raise RefusedError(f"{host} is not a public address")
    except BaseException:
        connection.close()
        raise
    return connection


class Fetcher:
    """One for a whole run: it remembers the rules of every host and when it was asked last."""

    def __init__(
        self,
        connect: Callable[[str, str, int | None], HTTPConnection] = connect,
        now: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self._connect = connect
        self._now = now
        self._sleep = sleep
        self._asked_at: dict[str, float] = {}
        self._pause: dict[str, float] = {}
        self._robots: dict[str, RobotFileParser | str] = {}  # the rules, or why there are none
        self._busy: dict[str, int] = {}

    def fetch(self, address: str, last: Visit | None = None) -> Answer:
        """Ask for one document. `last` is the visit that our newest copy comes from."""
        for _ in range(MAX_REDIRECTS + 1):
            self._check_robots(address)
            conditions = _conditions(address, last)
            with self._request(address, conditions) as response:
                if response.status == 304 and not conditions:
                    raise FailedError("HTTP 304, although we did not say what we have")
                target = response.headers.get("location")
                if response.status not in REDIRECTS or target is None:
                    return _read_answer(address, response, self._now)
                address = _follow(address, target)
        raise FailedError(f"more than {MAX_REDIRECTS} redirects")

    def _check_robots(self, address: str) -> None:
        host = _host(address)
        if status := self._busy.get(host):
            raise FailedError(f"not asked, because the server was busy before (HTTP {status})")
        root = urljoin(address, "/robots.txt")
        if root not in self._robots:
            try:
                self._robots[root] = self._read_robots(root)
            except (FailedError, RefusedError) as error:
                # RFC 9309: without an answer, assume that everything is forbidden.
                self._robots[root] = f"not asked, robots.txt: {error}"
        rules = self._robots[root]
        if isinstance(rules, str):
            raise FailedError(rules)
        if not rules.can_fetch(ROBOT, address):
            raise RefusedError(f"robots.txt of {urlsplit(address).hostname} does not allow it")
        pause = _wanted_pause(rules)
        if pause > LONGEST_PAUSE:
            raise RefusedError(f"robots.txt asks for {pause:g} seconds between two requests")
        self._pause[host] = max(pause, self._pause.get(host, 0))

    def _read_robots(self, address: str) -> RobotFileParser:
        rules = RobotFileParser()
        for _ in range(MAX_REDIRECTS + 1):
            with self._request(address) as response:
                target = response.headers.get("location")
                if response.status in REDIRECTS and target is not None:
                    address = _follow(address, target)
                    continue
                if response.status == 200:
                    _check_compression(response)
                    body = _read(response, MAX_ROBOTS_BYTES, self._now)
                    text = body.decode("utf-8-sig", "replace")
                    # The standard library knows only whole seconds.
                    text = DECIMAL_DELAY.sub(lambda m: f"{m[1]}{ceil(float(m[2]))}", text)
                    rules.parse(text.splitlines())
                elif 400 <= response.status < 500:
                    rules.parse([])  # there is no such file, so there are no rules
                else:
                    raise FailedError(f"HTTP {response.status}")
                return rules
        raise FailedError(f"more than {MAX_REDIRECTS} redirects")

    @contextmanager
    def _request(
        self, address: str, conditions: Mapping[str, str] | None = None
    ) -> Generator[HTTPResponse]:
        parts = urlsplit(address)
        host = _host(address)
        self._wait(host)
        connection = None
        try:
            connection = self._connect(parts.scheme, parts.hostname or "", parts.port)
            path = parts.path + (f"?{parts.query}" if parts.query else "")
            headers = {
                "Host": parts.netloc,
                "User-Agent": USER_AGENT,
                "Accept": "*/*",
                "Accept-Encoding": "identity",
                "Accept-Language": "mn",
                "Connection": "close",
            }
            connection.request("GET", path, headers={**headers, **(conditions or {})})
            with connection.getresponse() as response:
                if response.status in BUSY:
                    self._busy[host] = response.status
                    raise FailedError(f"HTTP {response.status}, the server is busy")
                if response.headers.defects:
                    # Python drops every header after a broken line, also how the body is packed.
                    raise FailedError("the answer has broken headers")
                yield response
        except (OSError, HTTPException, ValueError) as error:
            raise FailedError(_in_words(error)) from error
        finally:
            if connection is not None:
                connection.close()
            self._asked_at[host] = self._now()

    def _wait(self, host: str) -> None:
        if host in self._asked_at:
            pause = max(_random.uniform(*PAUSE), self._pause.get(host, 0))
            rest = self._asked_at[host] + pause - self._now()
            if rest > 0:
                self._sleep(rest)


def _host(address: str) -> str:
    """www.example.org and example.org are one machine, and so are http and https."""
    return (urlsplit(address).hostname or "").removeprefix("www.")


def _wanted_pause(rules: RobotFileParser) -> float:
    rate = rules.request_rate(ROBOT)
    per_request = rate.seconds / rate.requests if rate and rate.requests else 0
    return max(per_request, int(rules.crawl_delay(ROBOT) or 0))


def _follow(address: str, target: str) -> str:
    try:
        # http.client reads headers as Latin-1, but servers write addresses in UTF-8.
        target = target.encode("latin-1").decode("utf-8", "replace")
        return web_address(urldefrag(urljoin(address, target)).url)
    except ValueError as error:
        raise RefusedError(f"redirects to {target}: {error}") from error


def _conditions(address: str, last: Visit | None) -> dict[str, str]:
    """Ask only for a newer version, but only the page that gave us these values."""
    if last is None or last.final_address != address:
        return {}
    known = {
        "If-None-Match": last.headers.get("etag"),
        "If-Modified-Since": last.headers.get("last-modified"),
    }
    return {name: value for name, value in known.items() if value}


def _read_answer(address: str, response: HTTPResponse, now: Callable[[], float]) -> Answer:
    headers = {name: value for name in KEPT_HEADERS if (value := response.headers.get(name))}
    status = response.status
    if status == 304 or status in MISSING:
        return Answer(address, status, headers)
    if 400 <= status < 500:
        raise RefusedError(f"HTTP {status}, the server does not let us in")
    if status != 200:
        raise FailedError(f"HTTP {status}")
    _check_compression(response)
    length_known = response.length is not None or response.chunked
    kind = response.headers.get("content-type", "").split(";")[0].strip().lower()
    start = response.read(len(PDF_START))
    if start == PDF_START:  # often sent under another type
        kind = "application/pdf"
    if kind not in DOCUMENT_TYPES:
        raise RefusedError(f"the type is {kind or 'not given'}, and we keep only documents")
    body = _read(response, MAX_BYTES, now, start)
    if not body:
        raise FailedError("the answer is empty")
    return Answer(address, status, headers, kind, body, length_known)


def _check_compression(response: HTTPResponse) -> None:
    """We ask for the plain document. Other labels, such as `utf-8` or `none`, mean no harm."""
    label = response.headers.get("content-encoding", "")
    if COMPRESSIONS & {part.strip().lower() for part in label.split(",")}:
        raise RefusedError(f"comes only as {label}, and those are not the bytes of the document")


def _read(
    response: HTTPResponse, limit: int, now: Callable[[], float], start: bytes = b""
) -> bytes:
    """The whole body, or an error. Half a document is never returned."""
    body = bytearray(start)
    deadline = now() + DEADLINE
    while len(body) + (response.length or 0) <= limit:
        chunk = response.read1(65_536)
        if not chunk:
            if response.length:  # http.client does not complain when an answer breaks off
                raise FailedError(f"the answer broke off, {response.length} bytes are missing")
            return bytes(body)
        body += chunk
        if now() > deadline:
            raise FailedError(f"not complete after {DEADLINE // 60} minutes")
    raise RefusedError(f"larger than {limit / 1_000_000:g} MB")


def _in_words(error: Exception) -> str:
    match error:
        case ssl.SSLCertVerificationError():
            return f"the certificate is not valid ({error.verify_message})"
        case gaierror():
            return "host not found, or this machine has no network"
        case TimeoutError():
            return f"no answer for {SILENCE} seconds"
    return f"{type(error).__name__}: {error}"
