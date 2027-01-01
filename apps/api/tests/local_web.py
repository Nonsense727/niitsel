"""A small web on this machine. Every host name leads to it, so no test touches the network."""

from collections.abc import Generator
from contextlib import contextmanager
from dataclasses import dataclass, field
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from socket import gaierror
from ssl import SSLContext
from threading import Thread

from niitsel.modules.collection.polite import Fetcher


class Clock:
    """Time passes only while somebody waits, so the tests need no real pauses."""

    def __init__(self) -> None:
        self.time = 1000.0

    def now(self) -> float:
        return self.time

    def sleep(self, seconds: float) -> None:
        self.time += seconds


@dataclass(frozen=True)
class Page:
    body: bytes
    status: int
    headers: dict[str, str]


@dataclass(frozen=True)
class Request:
    address: str
    headers: dict[str, str]
    at: float


@dataclass
class LocalWeb:
    port: int = 0
    clock: Clock = field(default_factory=Clock)
    pages: dict[str, Page] = field(default_factory=dict)
    requests: list[Request] = field(default_factory=list)
    connections: list[str] = field(default_factory=list)
    missing_hosts: set[str] = field(default_factory=set)
    seconds_to_answer: float = 0

    def page(
        self, address: str, body: bytes | str = b"", status: int = 200, /, **headers: str
    ) -> None:
        """`address` is host and path. A header is written `content_type="text/html"`."""
        self.pages[address] = Page(
            body.encode() if isinstance(body, str) else body,
            status,
            {name.replace("_", "-"): value for name, value in headers.items()},
        )

    def robots(self, host: str, text: str) -> None:
        self.page(f"{host}/robots.txt", text, content_type="text/plain")

    def connect(self, _scheme: str, host: str, _port: int | None) -> HTTPConnection:
        self.connections.append(host)
        if host in self.missing_hosts:
            raise gaierror(8, "nodename nor servname provided, or not known")
        return HTTPConnection("127.0.0.1", self.port, timeout=1)

    def fetcher(self) -> Fetcher:
        return Fetcher(connect=self.connect, now=self.clock.now, sleep=self.clock.sleep)

    @property
    def asked(self) -> list[str]:
        return [request.address for request in self.requests]


@contextmanager
def local_web(tls: SSLContext | None = None) -> Generator[LocalWeb]:
    web = LocalWeb()

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            address = self.headers["Host"] + self.path
            headers = {name.lower(): value for name, value in self.headers.items()}
            web.requests.append(Request(address, headers, web.clock.now()))
            web.clock.sleep(web.seconds_to_answer)
            page = web.pages.get(address, Page(b"not here", 404, {}))
            etag = page.headers.get("etag")
            known = etag is not None and headers.get("if-none-match") == etag
            self.send_response(304 if known else page.status)
            for name, value in ({"content-length": str(len(page.body))} | page.headers).items():
                if value and (name == "etag" or not known):  # a 304 repeats as little as it may
                    self.send_header(name, value)
            self.end_headers()
            if not known:
                self.wfile.write(page.body)

        def log_message(self, format: str, *args: object) -> None:  # noqa: A002
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    if tls:
        server.socket = tls.wrap_socket(server.socket, server_side=True)
    web.port = server.server_address[1]
    thread = Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01})
    thread.start()
    try:
        yield web
    finally:
        server.shutdown()
        thread.join()
        server.server_close()
