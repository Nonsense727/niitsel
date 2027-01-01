"""One error shape for the whole API.

The web app maps `code` to Mongolian text. A response never repeats what the visitor sent:
an answer is a political opinion and must not reach a log through an error message.
"""

from collections.abc import Mapping
from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException


class ErrorField(BaseModel):
    path: str
    problem: str


class ErrorBody(BaseModel):
    code: str
    message: str
    fields: list[ErrorField] = []


class ApiError(Exception):
    """An expected failure with a stable code. Never put visitor input in `message`."""

    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(code)
        self.status = status
        self.code = code
        self.message = message


def _json(status: int, body: ErrorBody, headers: Mapping[str, str] | None = None) -> JSONResponse:
    return JSONResponse(
        body.model_dump(),
        status_code=status,
        headers={**(headers or {}), "Cache-Control": "no-store"},
    )


def _known_names(app: FastAPI) -> set[str]:
    """The field names of our own contract. Any other name in a request was chosen by the sender."""
    schemas = app.openapi()["components"]["schemas"].values()
    return {"body", "path", "query"} | {name for s in schemas for name in s.get("properties", {})}


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    def on_api_error(_: Request, error: ApiError) -> JSONResponse:
        return _json(error.status, ErrorBody(code=error.code, message=error.message))

    @app.exception_handler(HTTPException)
    def on_http_error(_: Request, error: HTTPException) -> JSONResponse:
        phrase = HTTPStatus(error.status_code).phrase
        body = ErrorBody(code=phrase.lower().replace(" ", "_"), message=f"{phrase}.")
        return _json(error.status_code, body, error.headers)

    @app.exception_handler(RequestValidationError)
    def on_validation_error(_: Request, error: RequestValidationError) -> JSONResponse:
        # The default handler echoes the rejected input. Keep only where and what kind.
        known = _known_names(app)
        fields = [
            ErrorField(
                path=".".join(
                    str(part) if isinstance(part, int) or part in known else "?"
                    for part in item["loc"]
                ),
                problem=item["type"],
            )
            for item in error.errors()
        ]
        return _json(
            422,
            ErrorBody(code="invalid_request", message="The request is not valid.", fields=fields),
        )
