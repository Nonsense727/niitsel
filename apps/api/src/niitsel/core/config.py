"""Settings. This is the only module that reads the environment."""

from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

LOCAL_DATABASE_URL = "postgresql+psycopg://niitsel@127.0.0.1:5433/niitsel"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file="../../.env", extra="ignore")

    database_url: str = LOCAL_DATABASE_URL
    # Swagger UI loads scripts from a CDN. On the address of the site they could read the visitor's
    # answers, so the page exists only where it is asked for: `make dev`.
    api_docs: bool = False

    # Collected public documents, never inside a git repository. Only `make archive` uses it.
    archive_dir: str = "~/niitsel-archive"

    @field_validator("database_url")
    @classmethod
    def use_psycopg(cls, value: str) -> str:
        """Neon and Vercel hand out postgres:// URLs; SQLAlchemy needs the driver name."""
        for prefix in ("postgres://", "postgresql://"):
            if value.startswith(prefix):
                return "postgresql+psycopg://" + value.removeprefix(prefix)
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
