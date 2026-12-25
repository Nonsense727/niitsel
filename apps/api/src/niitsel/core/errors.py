"""One error shape for the whole API.

The web app maps `code` to Mongolian text. A response never repeats what the visitor sent:
an answer is a political opinion and must not reach a log through an error message.
"""

from typing import TYPE_CHECKING

from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel

if TYPE_CHECKING:
    from fastapi import FastAPI, Request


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


def _json(status: int, body: ErrorBody) -> JSONResponse:
    return JSONResponse(
        body.model_dump(), status_code=status, headers={"Cache-Control": "no-store"}
    )


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    def on_api_error(_: Request, error: ApiError) -> JSONResponse:
        return _json(error.status, ErrorBody(code=error.code, message=error.message))

    @app.exception_handler(RequestValidationError)
    def on_validation_error(_: Request, error: RequestValidationError) -> JSONResponse:
        # The default handler echoes the rejected input. Keep only where and what kind.
        fields = [
            ErrorField(path=".".join(str(part) for part in item["loc"]), problem=item["type"])
            for item in error.errors()
        ]
        return _json(
            422,
            ErrorBody(code="invalid_request", message="The request is not valid.", fields=fields),
        )
