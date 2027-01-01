"""Settings. This is the only module that reads the environment."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

LOCAL_DATABASE_URL = "postgresql+psycopg://niitsel@127.0.0.1:5433/niitsel"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file="../../.env", extra="ignore")

    environment: Literal["local", "ci", "preview", "production"] = "local"
    database_url: str = LOCAL_DATABASE_URL
    archive_dir: Path = Path("~/niitsel-archive")  # never inside a git repository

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
