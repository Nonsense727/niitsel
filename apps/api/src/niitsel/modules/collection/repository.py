"""Everything the archiver reads from and writes to the disk."""

from pathlib import Path

import yaml
from pydantic import ValidationError
from pydantic_core import ErrorDetails

from niitsel.modules.collection.schemas import Source, SourceList


def load_sources(path: Path) -> list[Source]:
    """Read the list of sources. A mistake in it becomes a ValueError in plain words."""
    if not path.is_file():
        raise ValueError(f"{path} is missing: copy data/sources.example.yaml there and fill it in")
    try:
        content = yaml.safe_load(path.read_text(encoding="utf-8"))
        return SourceList.model_validate(content).sources
    except yaml.YAMLError as error:
        raise ValueError(f"{path} cannot be read: {error}") from error
    except ValidationError as error:
        problems = [_explain(item, content) for item in error.errors()]
        raise ValueError("\n  ".join([f"{path} has mistakes:", *problems])) from error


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
