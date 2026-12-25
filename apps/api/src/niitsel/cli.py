"""Maintenance commands. Run through `make`, for example `make gen`."""

import json
from pathlib import Path

import typer
from sqlalchemy.orm import Session

from niitsel.db.seeding import seed as write_demo
from niitsel.db.session import get_engine
from niitsel.main import app as api
from niitsel.modules.questionnaire.schemas import Questionnaire
from niitsel.seeds import load_demo

cli = typer.Typer(no_args_is_help=True, add_completion=False)

API_DIR = Path(__file__).resolve().parents[2]
WEB_CONTENT = API_DIR.parent / "web" / "src" / "content"


def _write_json(path: Path, document: object) -> None:
    text = json.dumps(document, indent=2, ensure_ascii=False)
    path.write_text(text + "\n", encoding="utf-8")
    typer.echo(f"wrote {path}")


@cli.callback()
def main() -> None:
    """niitsel maintenance commands."""


@cli.command()
def export_openapi(path: Path = API_DIR / "openapi.json") -> None:
    """Write the API contract that the web client is generated from."""
    _write_json(path, api.openapi())


@cli.command()
def export_questionnaire(path: Path = WEB_CONTENT / "questionnaire.gen.json") -> None:
    """Write the questions as a static file, so that the web app works while the API is down."""
    demo = load_demo().questionnaire
    _write_json(path, Questionnaire.model_validate(demo.model_dump()).model_dump())


@cli.command()
def seed() -> None:
    """Load the fictional demo data. Safe to repeat; refuses a database with real candidates."""
    with Session(get_engine()) as session, session.begin():
        write_demo(session, load_demo())
    typer.echo("demo data is loaded")


if __name__ == "__main__":
    cli()
