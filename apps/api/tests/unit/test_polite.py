"""How the archiver behaves towards a web server."""

import gzip
import re
import socket
import ssl
import subprocess
from collections.abc import Iterator
from datetime import UTC, datetime
from http.client import BadStatusLine, HTTPConnection, HTTPResponse
from itertools import pairwise
from pathlib import Path
from typing import cast
from unittest.mock import Mock
from urllib.parse import quote, unquote

import pytest
import truststore

from local_web import Clock, LocalWeb, local_web
from niitsel.modules.collection.polite import (
    MAX_BYTES,
    Answer,
    FailedError,
    Fetcher,
    RefusedError,
    _read,
    connect,
)
from niitsel.modules.collection.schemas import Visit

HTML = {"content_type": "text/html; charset=utf-8"}
PDF = {"content_type": "application/pdf"}


@pytest.fixture
def web() -> Iterator[LocalWeb]:
    with local_web() as web:
        yield web


def pauses(web: LocalWeb) -> list[float]:
    times = [request.at for request in web.requests]
    return [later - earlier for earlier, later in pairwise(times)]


# what arrives


def test_a_document_arrives_untouched(web: LocalWeb) -> None:
    body = b"%PDF-1.7\r\n\x00\xff programme"
    web.page("example.org/first.pdf", body, etag='"v1"', set_cookie="visitor=7", **PDF)

    answer = web.fetcher().fetch("https://example.org/first.pdf")

    assert answer.body == body
    assert (answer.status, answer.type) == (200, "application/pdf")
    assert answer.final_address == "https://example.org/first.pdf"
    assert answer.headers["etag"] == '"v1"'
    assert answer.headers.keys() == {"content-type", "content-length", "date", "etag"}


def test_a_request_is_honest_and_names_nobody(web: LocalWeb) -> None:
    web.page("example.org/", "page", **HTML)

    web.fetcher().fetch("https://example.org/")

    for request in web.requests:
        agent = request.headers["user-agent"]
        assert agent.startswith("election-archiver/")
        assert not re.search(r"@|http|niitsel|mozilla", agent, re.IGNORECASE)
        assert not {"cookie", "referer", "from"} & request.headers.keys()


# robots.txt


def test_robots_txt_is_asked_first_and_once(web: LocalWeb) -> None:
    web.robots("example.org", "User-agent: *\nDisallow: /private")
    web.page("example.org/a", "a", **HTML)
    web.page("example.org/b", "b", **HTML)
    fetcher = web.fetcher()

    fetcher.fetch("https://example.org/a")
    fetcher.fetch("https://example.org/b")

    assert web.asked == ["example.org/robots.txt", "example.org/a", "example.org/b"]


@pytest.mark.parametrize(
    "rules",
    [
        "User-agent: *\nDisallow: /files/",
        "User-agent: *\nDisallow: /*.pdf$",
        "User-agent: *\nAllow: /\nDisallow: /files/first",
        "User-agent: *\nDisallow:\n\nUser-agent: election-archiver\nDisallow: /",
        "\ufeffUser-agent: *\nDisallow: /",
    ],
)
def test_a_forbidden_page_is_never_asked_for(web: LocalWeb, rules: str) -> None:
    web.robots("example.org", rules)
    web.page("example.org/files/first.pdf", b"%PDF-", **PDF)

    with pytest.raises(RefusedError, match=r"robots\.txt"):
        web.fetcher().fetch("https://example.org/files/first.pdf")

    assert web.asked == ["example.org/robots.txt"]


@pytest.mark.parametrize(
    "rules",
    [
        "User-agent: *\nDisallow: /\nAllow: /files/",
        "User-agent: *\nDisallow: /\n\nUser-agent: Election-Archiver\nAllow: /",
        "User-agent: another-bot\nDisallow: /",
        "<!doctype html><title>Our site answers every address with a page</title>",
    ],
)
def test_a_permitted_page_is_fetched(web: LocalWeb, rules: str) -> None:
    web.robots("example.org", rules)
    web.page("example.org/files/first.pdf", b"%PDF-", **PDF)

    assert web.fetcher().fetch("https://example.org/files/first.pdf").status == 200


def test_robots_txt_may_lie_behind_a_redirect(web: LocalWeb) -> None:
    web.page("example.org/robots.txt", "", 301, location="https://www.example.org/robots.txt")
    web.robots("www.example.org", "User-agent: *\nDisallow: /")

    with pytest.raises(RefusedError, match=r"robots\.txt"):
        web.fetcher().fetch("https://example.org/")


@pytest.mark.parametrize("status", [429, 500, 503])
def test_without_an_answer_about_robots_txt_the_host_is_left_alone(
    web: LocalWeb, status: int
) -> None:
    web.page("example.org/robots.txt", "", status)
    web.page("example.org/", "page", **HTML)
    fetcher = web.fetcher()

    with pytest.raises(FailedError, match=rf"^not asked, robots\.txt: HTTP {status}"):
        fetcher.fetch("https://example.org/")
    with pytest.raises(FailedError, match=r"^not asked"):
        fetcher.fetch("https://example.org/")

    assert web.asked == ["example.org/robots.txt"]


def test_trouble_with_one_spelling_of_a_host_does_not_block_the_other(web: LocalWeb) -> None:
    web.missing_hosts.add("www.example.org")
    web.page("example.org/", "page", **HTML)
    fetcher = web.fetcher()

    with pytest.raises(FailedError, match="host not found"):
        fetcher.fetch("https://www.example.org/")

    assert fetcher.fetch("https://example.org/").status == 200


def test_a_compressed_robots_txt_is_no_permission(web: LocalWeb) -> None:
    rules = gzip.compress(b"User-agent: *\nDisallow: /")
    web.page("example.org/robots.txt", rules, content_encoding="gzip")
    web.page("example.org/", "page", **HTML)

    with pytest.raises(FailedError, match=r"robots\.txt: comes only as gzip"):
        web.fetcher().fetch("https://example.org/")

    assert web.asked == ["example.org/robots.txt"]


def test_a_strange_robots_txt_is_no_permission(web: LocalWeb) -> None:
    web.page("example.org/robots.txt", "", 302, location="https://www.facebook.com/robots.txt")
    web.page("example.org/", "page", **HTML)
    fetcher = web.fetcher()

    for _ in range(2):
        with pytest.raises(FailedError, match=r"robots\.txt: redirects"):
            fetcher.fetch("https://example.org/")

    assert web.asked == ["example.org/robots.txt"]


# pauses


def test_two_to_five_seconds_lie_between_requests_to_a_host(web: LocalWeb) -> None:
    web.page("example.org/old", "", 301, location="/new")
    web.page("example.org/new", "new", **HTML)
    web.page("www.example.org/other", "other", **HTML)
    fetcher = web.fetcher()

    for _ in range(5):
        fetcher.fetch("https://example.org/old")
        fetcher.fetch("https://www.example.org/other")

    assert len(web.requests) == 2 + 5 * 3
    assert all(2 <= pause <= 5 for pause in pauses(web)), pauses(web)
    assert len(set(pauses(web))) > 5  # not a fixed beat


def test_another_host_does_not_wait(web: LocalWeb) -> None:
    web.page("one.example.org/", "one", **HTML)
    web.page("two.example.org/", "two", **HTML)
    fetcher = web.fetcher()

    fetcher.fetch("https://one.example.org/")
    fetcher.fetch("https://two.example.org/")

    assert pauses(web)[1] == 0


def test_the_pause_starts_when_the_answer_is_complete(web: LocalWeb) -> None:
    web.seconds_to_answer = 30
    web.page("example.org/", "page", **HTML)

    web.fetcher().fetch("https://example.org/")

    assert all(32 <= pause <= 35 for pause in pauses(web)), pauses(web)


@pytest.mark.parametrize(
    ("rule", "seconds"),
    [
        ("Crawl-delay: 20", 20),
        ("Crawl-delay: 20.0", 20),
        ("crawl-delay : 7.5", 8),
        ("Request-rate: 1/30", 30),
        ("Request-rate: 2/30", 15),
        ("Crawl-delay: 20\nRequest-rate: 1/30", 30),
    ],
)
def test_a_longer_pause_in_robots_txt_counts(web: LocalWeb, rule: str, seconds: int) -> None:
    web.robots("example.org", f"User-agent: *\n{rule}")
    web.page("example.org/", "page", **HTML)
    fetcher = web.fetcher()

    fetcher.fetch("https://example.org/")
    fetcher.fetch("https://example.org/")

    assert pauses(web) == [seconds, seconds]


def test_a_rule_that_makes_no_sense_changes_nothing(web: LocalWeb) -> None:
    web.robots("example.org", "User-agent: *\nRequest-rate: 0/30\nCrawl-delay: soon")
    web.page("example.org/", "page", **HTML)

    web.fetcher().fetch("https://example.org/")

    assert 2 <= pauses(web)[0] <= 5


def test_a_pause_of_hours_is_left_to_a_person(web: LocalWeb) -> None:
    web.robots("example.org", "User-agent: *\nCrawl-delay: 7200")

    with pytest.raises(RefusedError, match="7200 seconds"):
        web.fetcher().fetch("https://example.org/")


@pytest.mark.parametrize("status", [429, 503])
def test_a_busy_host_is_left_alone_for_the_rest_of_the_run(web: LocalWeb, status: int) -> None:
    web.page("example.org/a", "", status)
    web.page("example.org/b", "b", **HTML)
    fetcher = web.fetcher()

    with pytest.raises(FailedError, match=f"^HTTP {status}"):
        fetcher.fetch("https://example.org/a")
    for address in ("https://example.org/b", "https://www.example.org/"):
        with pytest.raises(FailedError, match=f"^not asked.*HTTP {status}"):
            fetcher.fetch(address)

    assert web.asked == ["example.org/robots.txt", "example.org/a"]


# redirects


@pytest.mark.parametrize("status", [301, 302, 303, 307, 308])
def test_a_redirect_is_followed_and_its_end_is_named(web: LocalWeb, status: int) -> None:
    web.page("example.org/", "", status, location="https://new.example.org/home#top")
    web.page("new.example.org/home", "home", **HTML)

    answer = web.fetcher().fetch("https://example.org/")

    assert (answer.body, answer.final_address) == (b"home", "https://new.example.org/home")


def test_a_redirect_may_be_written_in_cyrillic(web: LocalWeb) -> None:
    on_the_wire = "/хөтөлбөр".encode().decode("latin-1")
    web.page("example.org/", "", 302, location=on_the_wire)
    web.page(f"example.org{quote('/хөтөлбөр')}", "page", **HTML)

    answer = web.fetcher().fetch("https://example.org/")

    assert unquote(answer.final_address) == "https://example.org/хөтөлбөр"


def test_the_end_of_a_redirect_has_its_own_robots_txt(web: LocalWeb) -> None:
    web.page("example.org/", "", 302, location="https://closed.example.org/")
    web.robots("closed.example.org", "User-agent: *\nDisallow: /")

    with pytest.raises(RefusedError, match=r"robots\.txt of closed\.example\.org"):
        web.fetcher().fetch("https://example.org/")

    assert "closed.example.org/" not in web.asked


@pytest.mark.parametrize(
    ("location", "reason"),
    [
        ("https://www.facebook.com/someone", "login"),
        ("file:///etc/passwd", "http"),
        ("http://[broken/", "redirect"),
    ],
)
def test_a_redirect_cannot_lead_out_of_our_rules(web: LocalWeb, location: str, reason: str) -> None:
    web.page("example.org/", "", 302, location=location)

    with pytest.raises(RefusedError, match=reason):
        web.fetcher().fetch("https://example.org/")


def test_a_circle_of_redirects_ends(web: LocalWeb) -> None:
    web.page("example.org/", "", 302, location="/")

    with pytest.raises(FailedError, match="redirects"):
        web.fetcher().fetch("https://example.org/")

    assert web.asked.count("example.org/") == 6


# what we do not take


@pytest.mark.parametrize(
    "content_type", ["application/zip", "video/mp4", "application/json", "application/octet-stream"]
)
def test_other_types_are_refused(web: LocalWeb, content_type: str) -> None:
    web.page("example.org/file", b"PK\x03\x04 something", content_type=content_type)

    with pytest.raises(RefusedError, match=content_type):
        web.fetcher().fetch("https://example.org/file")


@pytest.mark.parametrize("content_type", ["application/octet-stream", "", "text/html"])
def test_a_pdf_is_a_pdf_whatever_the_server_calls_it(web: LocalWeb, content_type: str) -> None:
    web.page("example.org/file", b"%PDF-1.7 programme", content_type=content_type)

    answer = web.fetcher().fetch("https://example.org/file")

    assert (answer.type, answer.body) == ("application/pdf", b"%PDF-1.7 programme")


def test_a_huge_document_is_refused_before_it_is_read(web: LocalWeb) -> None:
    web.page("example.org/big.pdf", b"%PDF-", content_length=str(MAX_BYTES + 1), **PDF)

    with pytest.raises(RefusedError, match="50 MB"):
        web.fetcher().fetch("https://example.org/big.pdf")


def test_a_document_of_unknown_length_has_the_same_limit(
    web: LocalWeb, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("niitsel.modules.collection.polite.MAX_BYTES", 1000)
    web.page("example.org/fits.pdf", b"%PDF-".ljust(1000), content_length="", **PDF)
    web.page("example.org/big.pdf", b"%PDF-".ljust(1001), content_length="", **PDF)
    fetcher = web.fetcher()

    assert len(fetcher.fetch("https://example.org/fits.pdf").body) == 1000
    with pytest.raises(RefusedError, match="larger"):
        fetcher.fetch("https://example.org/big.pdf")


def test_a_compressed_answer_is_refused_because_its_bytes_are_not_the_document(
    web: LocalWeb,
) -> None:
    web.page("example.org/", b"\x1f\x8b...", content_encoding="gzip", **HTML)

    with pytest.raises(RefusedError, match="gzip"):
        web.fetcher().fetch("https://example.org/")

    assert web.requests[-1].headers["accept-encoding"] == "identity"


@pytest.mark.parametrize("label", ["identity", "Identity", "none", "utf-8"])
def test_a_label_that_is_no_compression_does_not_matter(web: LocalWeb, label: str) -> None:
    web.page("example.org/", "page", content_encoding=label, **HTML)

    assert web.fetcher().fetch("https://example.org/").body == b"page"


@pytest.mark.parametrize("status", [401, 403, 451])
def test_a_closed_door_stays_closed(web: LocalWeb, status: int) -> None:
    web.page("example.org/", "no", status, **HTML)

    with pytest.raises(RefusedError, match=f"HTTP {status}"):
        web.fetcher().fetch("https://example.org/")


# trouble


def test_half_a_document_is_not_a_document(web: LocalWeb) -> None:
    web.page("example.org/first.pdf", b"%PDF- half", content_length="5000", **PDF)

    with pytest.raises(FailedError, match="4990 bytes are missing"):
        web.fetcher().fetch("https://example.org/first.pdf")


def test_an_answer_in_pieces_is_put_together(web: LocalWeb) -> None:
    pieces = b"7\r\n%PDF-1.\r\n9\r\n7 program\r\n0\r\n\r\n"
    web.page("example.org/", pieces, content_length="", transfer_encoding="chunked", **PDF)

    answer = web.fetcher().fetch("https://example.org/")

    assert (answer.body, answer.length_known) == (b"%PDF-1.7 program", True)


def test_a_missing_last_piece_is_noticed(web: LocalWeb) -> None:
    pieces = b"7\r\n%PDF-1.\r\n9\r\n7 prog"
    web.page("example.org/", pieces, content_length="", transfer_encoding="chunked", **PDF)

    with pytest.raises(FailedError, match="IncompleteRead"):
        web.fetcher().fetch("https://example.org/")


def test_broken_headers_are_not_guessed_at(web: LocalWeb) -> None:
    """Python drops every header after a broken line, and with it how the body is packed."""
    headers = {"x-powered-by ": "PHP", "transfer-encoding": "chunked", "content-length": ""}
    web.page("example.org/", b"4\r\npage\r\n0\r\n\r\n", **HTML, **headers)

    with pytest.raises(FailedError, match="broken headers"):
        web.fetcher().fetch("https://example.org/")


def test_a_length_that_was_not_given_is_admitted(web: LocalWeb) -> None:
    web.page("example.org/", "page", content_length="", **HTML)

    assert not web.fetcher().fetch("https://example.org/").length_known


def test_an_empty_answer_is_not_a_document(web: LocalWeb) -> None:
    web.page("example.org/", b"", **HTML)

    with pytest.raises(FailedError, match="empty"):
        web.fetcher().fetch("https://example.org/")


def test_a_broken_server_can_be_tried_again(web: LocalWeb) -> None:
    web.page("example.org/", "oops", 500, **HTML)

    with pytest.raises(FailedError, match="HTTP 500"):
        web.fetcher().fetch("https://example.org/")


def test_a_host_that_does_not_exist_is_asked_once(web: LocalWeb) -> None:
    web.missing_hosts.add("example.org")
    fetcher = web.fetcher()

    for _ in range(2):
        with pytest.raises(FailedError, match="host not found"):
            fetcher.fetch("https://example.org/")

    assert web.connections == ["example.org"]


def invalid_certificate() -> ssl.SSLCertVerificationError:
    error = ssl.SSLCertVerificationError("certificate verify failed")
    error.verify_message = "self-signed certificate"
    return error


@pytest.mark.parametrize(
    ("trouble", "words"),
    [
        (TimeoutError("timed out"), "no answer for 30 seconds"),
        (ConnectionResetError(54, "Connection reset by peer"), "Connection reset by peer"),
        (BadStatusLine("what?"), "what?"),
        (invalid_certificate(), "certificate is not valid .self-signed"),
        (ValueError("Invalid header value"), "Invalid header value"),
    ],
)
def test_trouble_is_told_in_words(trouble: Exception, words: str) -> None:
    def broken(*_: object) -> HTTPConnection:
        raise trouble

    with pytest.raises(FailedError, match=words):
        Fetcher(connect=broken).fetch("https://example.org/")


def test_a_certificate_that_nobody_signed_is_not_accepted(tmp_path: Path) -> None:
    key, certificate = tmp_path / "key.pem", tmp_path / "certificate.pem"
    command = "openssl req -x509 -nodes -days 1 -newkey rsa:2048 -subj /CN=localhost"
    subprocess.run(  # noqa: S603
        [*command.split(), "-keyout", key, "-out", certificate], check=True, capture_output=True
    )
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(certificate, key)
    with local_web(tls=context) as web, pytest.raises(ssl.SSLCertVerificationError):
        connect("https", "localhost", web.port)


def test_the_operating_system_judges_certificates(monkeypatch: pytest.MonkeyPatch) -> None:
    """Python's own list is old on macOS and refuses sites that every browser opens."""
    opened = Mock(**{"return_value.sock.getpeername.return_value": ("93.184.215.14", 443)})
    monkeypatch.setattr("niitsel.modules.collection.polite.HTTPSConnection", opened)

    connect("https", "example.org", None)

    context = opened.call_args.kwargs["context"]
    assert isinstance(context, truststore.SSLContext)
    assert context.verify_mode == ssl.CERT_REQUIRED
    assert context.check_hostname


def test_a_server_that_only_drips_is_left() -> None:
    clock = Clock()

    class Drip:
        length = None

        def read1(self, _: int) -> bytes:
            clock.sleep(100)
            return b"x"

    with pytest.raises(FailedError, match="not complete after 10 minutes"):
        _read(cast("HTTPResponse", Drip()), MAX_BYTES, clock.now)


@pytest.mark.parametrize(
    "peer", ["127.0.0.1", "10.0.0.5", "192.168.1.1", "169.254.169.254", "::1", "fd00::1"]
)
def test_this_machine_and_its_network_are_out_of_reach(
    peer: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    line = Mock(**{"getpeername.return_value": (peer, 80)})
    monkeypatch.setattr(socket, "create_connection", lambda *_: line)

    with pytest.raises(RefusedError, match="not a public address"):
        connect("http", "example.org", None)

    line.sendall.assert_not_called()
    line.close.assert_called_once()


@pytest.mark.parametrize("scheme", ["http", "https"])
def test_no_connection_waits_forever(scheme: str, monkeypatch: pytest.MonkeyPatch) -> None:
    opened = Mock(side_effect=ConnectionRefusedError)
    monkeypatch.setattr(socket, "create_connection", opened)

    with pytest.raises(ConnectionRefusedError):
        connect(scheme, "example.org", None)

    assert opened.call_args.args[1] == 30


# a page we already have


def last_visit(address: str, final_address: str, /, **headers: str) -> Visit:
    return Visit(
        source="commission",
        address=address,
        final_address=final_address,
        visited_at=datetime(2027, 1, 19, tzinfo=UTC),
        outcome="new",
        headers=headers,
    )


def test_an_unchanged_page_is_not_sent_again(web: LocalWeb) -> None:
    web.page("example.org/", "page", etag='"v1"', **HTML)
    last = last_visit("https://example.org/", "https://example.org/", etag='"v1"')

    answer = web.fetcher().fetch("https://example.org/", last)

    assert (answer.status, answer.body) == (304, b"")


def test_what_we_know_is_only_told_to_the_page_it_came_from(web: LocalWeb) -> None:
    web.page("example.org/", "", 302, location="/home")
    web.page("example.org/home", "home", **HTML)
    last = last_visit(
        "https://example.org/",
        "https://example.org/home",
        **{"etag": '"v1"', "last-modified": "Tue, 19 Jan 2027 01:00:00 GMT"},
    )

    assert web.fetcher().fetch("https://example.org/", last).status == 200

    first, second = web.requests[-2:]
    assert not {"if-none-match", "if-modified-since"} & first.headers.keys()
    assert second.headers["if-none-match"] == '"v1"'
    assert second.headers["if-modified-since"] == "Tue, 19 Jan 2027 01:00:00 GMT"


def test_unchanged_is_no_answer_to_a_first_question(web: LocalWeb) -> None:
    web.page("example.org/", "", 304)

    with pytest.raises(FailedError, match="HTTP 304"):
        web.fetcher().fetch("https://example.org/")


@pytest.mark.parametrize("status", [404, 410])
def test_a_missing_page_is_an_answer(web: LocalWeb, status: int) -> None:
    web.page("example.org/", "gone", status, **HTML)

    answer = web.fetcher().fetch("https://example.org/")

    assert answer == Answer("https://example.org/", status, answer.headers)
