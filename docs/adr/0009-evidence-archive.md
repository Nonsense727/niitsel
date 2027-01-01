# 0009 Keep dated copies of public documents, outside the repository

2027-01-01, accepted

## Context

A stance needs its quote, link and date. Candidates are nominated on 16–18 January 2027 and must take their campaign pages down on 23 February, so a page that is not copied in time is lost. There is one laptop and no budget, and this repository is public.

## Options

- **WARC**, the format of web archives. Complete and replayable, but it needs a library and special viewers.
- **A headless browser.** Sees pages that are built by JavaScript, but keeps its own rendering instead of what the server sent, and asks each site for hundreds of files.
- **Plain requests.** The untouched bytes under their SHA-256 and a small record of every visit. Opens with a double click, is checked with `shasum`, needs the Python standard library and one small helper.

## Decision

Plain requests, as the `collection` module and the command `make archive`.

- **The list is written by hand** and holds single addresses. Nothing is followed from a page, so the dry run shows exactly what will be asked for. Publishers are official bodies, parties and candidates. There is no kind for news, and sites behind a login are refused.
- **Polite.** robots.txt first, as in [RFC 9309](https://www.rfc-editor.org/rfc/rfc9309): without an answer from the server nothing is fetched. One request at a time, 2 to 5 seconds between two requests to a host, more if robots.txt asks for it. After 429 or 503 the host is left alone until the next run. No login, block or certificate error is worked around.
- **The user agent says what it is** and names nobody.
- **The operating system judges certificates**, through the new dependency `truststore` (MIT, 56 KB, none of its own; it was already locked through a test library). On macOS the list that Python uses is old: on 2027-01-01 it refused two of four official sites that every browser opens, one for a missing root, one because the server leaves out a part of its chain. Expired, unsigned and wrong certificates are still refused, and no setting turns the check off.
- **Write once.** `files/` holds each content once. `records/` gets one file for every visit, also when nothing changed or the page is gone, so the archive shows how long a page was online. Nothing is rewritten.
- **Private.** The folder is `~/niitsel-archive` unless `ARCHIVE_DIR` says otherwise, and a folder inside a git repository is refused. The list lies there too, because it names real people. The API cannot import the module.

The idea of one polite client that stops at a block, and the first knowledge of Mongolian official sites, come from the earlier public project [hack-the-system-backend](https://github.com/Nonsense727/hack-the-system-backend) (`crawlers/polite.py`, `registry/`). The code is new: that client took a missing robots.txt answer for a permission and waited one second.

## Consequences

- A page that is built in the browser arrives as an empty shell. The report says so, and such a page has to be saved by hand.
- Images and styles of a page are not copied. The text and the documents are what a stance quotes.
- The time of a visit is the clock of the laptop. The `date` header of the server is kept beside it.
- One laptop is one place. [runbook.md](../runbook.md) asks for a second copy after every run.
