"""Everything the archiver reads from and writes to the disk."""

import fcntl
import hashlib
import os
from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path

import yaml
from pydantic import ValidationError
from pydantic_core import ErrorDetails
from yaml.constructor import ConstructorError

from niitsel.modules.collection.schemas import DOCUMENT_TYPES, Source, SourceList, Visit


class ArchiveError(Exception):
    """Something that only a person can put right: the list, the folder or a second run."""


class _Loader(yaml.SafeLoader):
    """Refuses a repeated key. YAML keeps the last one, so a forgotten dash would drop a source."""

    def construct_mapping(self, node: yaml.MappingNode, deep: bool = False) -> dict:
        names = set()
        for key, _ in node.value:
            name = str(key.value)
            if name in names:
                problem = f"{name} is written twice, perhaps a dash is missing"
                raise ConstructorError(None, None, problem, key.start_mark)
            names.add(name)
        return super().construct_mapping(node, deep)


def load_sources(path: Path) -> list[Source]:
    if not path.is_file():
        raise ArchiveError(
            f"{path} is missing: copy data/sources.example.yaml there and fill it in"
        )
    try:
        content = yaml.load(path.read_text(encoding="utf-8"), Loader=_Loader)  # noqa: S506
        return SourceList.model_validate(content).sources
    except UnicodeDecodeError as error:
        raise ArchiveError(f"{path} is not saved as UTF-8 text") from error
    except yaml.YAMLError as error:
        raise ArchiveError(f"{path} cannot be read: {error}") from error
    except ValidationError as error:
        problems = [_explain(item, content) for item in error.errors()]
        raise ArchiveError("\n  ".join([f"{path} has mistakes:", *problems])) from error


def _explain(problem: ErrorDetails, content: object) -> str:
    text = problem["msg"].removeprefix("Value error, ")
    shown = f" ({problem['input']})" if isinstance(problem["input"], str) else ""
    return f"{_place(problem['loc'], content)}: {text}{shown}"


def _place(loc: tuple[int | str, ...], content: object) -> str:
    """Name a source by its code, because nobody counts to `sources.7`."""
    match loc, content:
        case ("sources", int(index), *rest), {"sources": [*sources]}:
            source = sources[index]
            code = source.get("code", index + 1) if isinstance(source, dict) else index + 1
            return ".".join(str(part) for part in (code, *rest))
    return ".".join(str(part) for part in loc) or "list"


class Archive:
    """`files/` holds each content once, `records/` one file for every visit.

    Nothing is rewritten: a changed page is a new file, a new visit is a new record.
    """

    def __init__(self, folder: Path) -> None:
        self.folder = folder.expanduser().resolve()
        if any((place / ".git").exists() for place in (self.folder, *self.folder.parents)):
            raise ArchiveError(
                f"{self.folder} lies inside a git repository, where collected documents could be"
                " published by mistake: set ARCHIVE_DIR to another folder"
            )

    @contextmanager
    def locked(self) -> Generator[None]:
        """Two runs at once would ask a server more often than we promise."""
        self.folder.mkdir(parents=True, exist_ok=True)
        self.folder.chmod(0o700)
        with (self.folder / ".lock").open("w") as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                raise ArchiveError(f"another run is using {self.folder}") from None
            yield

    def newest_copies(self) -> dict[str, Visit]:
        """For every address the last visit at which it still had content."""
        visits = [_read_record(path) for path in self.folder.glob("records/*/[0-9]*.json")]
        visits.sort(key=lambda visit: visit.visited_at)
        return {visit.address: visit for visit in visits if visit.sha256}

    def holds(self, visit: Visit) -> bool:
        return _is_intact(self.folder / visit.file, visit.sha256)

    def keep(self, body: bytes, kind: str) -> tuple[str, str]:
        """Store the bytes unless they are here already. Returns their hash and their place."""
        sha256 = hashlib.sha256(body).hexdigest()
        shelf = self.folder / "files" / sha256[:2]
        path = next(shelf.glob(f"{sha256}.*"), shelf / f"{sha256}{DOCUMENT_TYPES[kind]}")
        if not _is_intact(path, sha256):
            _write(path, body)
        return sha256, path.relative_to(self.folder).as_posix()

    def record(self, visit: Visit) -> None:
        address = hashlib.sha256(visit.address.encode()).hexdigest()[:8]
        name = f"{visit.visited_at:%Y-%m-%dT%H%M%SZ}-{address}.json"
        text = visit.model_dump_json(indent=2, exclude_defaults=True) + "\n"
        _write(self.folder / "records" / visit.source / name, text.encode())


def _read_record(path: Path) -> Visit:
    try:
        return Visit.model_validate_json(path.read_bytes())
    except ValidationError as error:
        raise ArchiveError(f"{path} cannot be read, move it out of the archive") from error


def _is_intact(path: Path, sha256: str) -> bool:
    return path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest() == sha256


def _write(path: Path, data: bytes) -> None:
    """The whole file or none of it, and closed to later changes."""
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_name(f".{path.name}.part")
    part.unlink(missing_ok=True)
    with part.open("wb") as file:
        file.write(data)
        file.flush()
        os.fsync(file.fileno())
    part.chmod(0o444)
    part.replace(path)
