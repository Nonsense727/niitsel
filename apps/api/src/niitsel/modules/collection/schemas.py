"""The list of sources, and the record of a visit."""

from collections import Counter
from typing import Annotated, Literal, Self
from urllib.parse import urlsplit

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    HttpUrl,
    StringConstraints,
    TypeAdapter,
    ValidationError,
    model_validator,
)

LOGIN_SITES = (
    "facebook.com",
    "fb.com",
    "instagram.com",
    "linkedin.com",
    "threads.com",
    "threads.net",
    "tiktok.com",
    "twitter.com",
    "x.com",
)
DOCUMENT_TYPES = {
    "text/html": ".html",
    "application/xhtml+xml": ".html",
    "text/plain": ".txt",
    "application/pdf": ".pdf",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
_HTTP_URL = TypeAdapter(HttpUrl)


def web_address(text: str) -> str:
    """One spelling for one address. Raises ValueError for an address that we do not visit."""
    if not text.lower().startswith(("http://", "https://")):
        raise ValueError("an address starts with http:// or https://")
    try:
        address = str(_HTTP_URL.validate_python(text))
    except ValidationError as error:
        raise ValueError(error.errors()[0]["msg"]) from None
    parts = urlsplit(address)
    if parts.username or parts.password:
        raise ValueError("an address must not hold a user name or password")
    if parts.fragment:
        raise ValueError("leave out the part after #, a server never sees it")
    host = parts.hostname or ""
    if any(host == site or host.endswith(f".{site}") for site in LOGIN_SITES):
        raise ValueError(f"{host} keeps its pages behind a login")
    return address


type Code = Annotated[str, StringConstraints(pattern=r"^[a-z0-9-]{1,64}$")]
type Address = Annotated[str, AfterValidator(web_address)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Source(Strict):
    code: Code
    name: Annotated[str, StringConstraints(min_length=1)]
    publisher: Literal["official", "party", "candidate"]  # on purpose no kind for news
    addresses: Annotated[list[Address], Field(min_length=1)]


class SourceList(Strict):
    sources: Annotated[list[Source], Field(min_length=1)]

    @model_validator(mode="after")
    def nothing_is_listed_twice(self) -> Self:
        names = [source.code for source in self.sources]
        names += [address for source in self.sources for address in source.addresses]
        if twice := [name for name, times in Counter(names).items() if times > 1]:
            raise ValueError(f"listed twice: {', '.join(twice)}")
        return self


type Outcome = Literal["new", "changed", "unchanged", "gone", "refused", "failed"]


class Visit(Strict):
    """What one address answered at one moment. Written once and never changed."""

    source: Code
    address: str
    visited_at: AwareDatetime
    outcome: Outcome
    note: str = ""
    final_address: str = ""
    status: int | None = None
    headers: dict[str, str] = {}
    type: str = ""
    size: int | None = None
    sha256: str = ""
    file: str = ""
