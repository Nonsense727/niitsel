"""The API application."""

import sys

from fastapi import FastAPI
from pydantic import BaseModel

from niitsel import __version__
from niitsel.core.errors import install_error_handlers
from niitsel.modules.matching.router import router as matching
from niitsel.modules.questionnaire.router import router as questionnaire

app = FastAPI(
    title="niitsel API",
    version=__version__,
    description="Compares a visitor's answers with sourced candidate stances.",
    docs_url="/api/docs",
    redoc_url=None,
    openapi_url="/api/openapi.json",
)
install_error_handlers(app)
app.include_router(questionnaire)
app.include_router(matching)


class Health(BaseModel):
    status: str
    version: str
    python: str


@app.get("/api/health", tags=["system"], operation_id="health")
def health() -> Health:
    """Does not touch the database, so that monitoring never keeps Neon awake."""
    return Health(status="ok", version=__version__, python=sys.version.split()[0])
