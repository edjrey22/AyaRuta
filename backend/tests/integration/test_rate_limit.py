import pytest
from fastapi.testclient import TestClient

pytestmark = pytest.mark.integration


def test_rate_limit_returns_429(client, monkeypatch):
    from app.infrastructure.config import get_settings
    from app.main import create_app

    monkeypatch.setenv("AYARUTA_RATE_LIMIT_PER_MINUTE", "3")
    get_settings.cache_clear()
    with TestClient(create_app()) as c:
        codes = [c.get("/api/v1/edges/1/forecast").status_code for _ in range(5)]
    get_settings.cache_clear()
    assert codes[:3] == [200, 200, 200] and codes[-1] == 429
