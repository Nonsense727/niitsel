import json
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

WEB_FILE = (
    Path(__file__).resolve().parents[3] / "web" / "src" / "content" / "questionnaire.gen.json"
)


def test_the_api_and_the_static_web_file_agree(client: TestClient) -> None:
    response = client.get("/api/v1/questionnaire")

    assert response.status_code == 200
    assert response.json() == json.loads(WEB_FILE.read_text(encoding="utf-8"))


@pytest.mark.usefixtures("engine")
def test_models_and_migrations_agree(alembic_config: Config) -> None:
    command.check(alembic_config)
