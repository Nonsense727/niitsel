from fastapi.testclient import TestClient

from niitsel.main import app


def test_health_needs_no_database() -> None:
    response = TestClient(app).get("/api/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["python"].startswith("3.14.")


def test_vercel_entry_point_is_the_same_app() -> None:
    from index import app as vercel_app

    assert vercel_app is app
