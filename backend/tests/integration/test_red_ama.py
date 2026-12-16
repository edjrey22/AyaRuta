"""Spec 006: la red real del AMA se carga y permite rutas reales."""
import pytest
from fastapi.testclient import TestClient

from app.infrastructure.config import get_settings
from app.infrastructure.persistence.base import Base
from app.infrastructure.persistence.repositories import clear_graph_cache
from app.infrastructure.persistence.session import get_engine, reset_engines, session_factory
from app.infrastructure.seed.red_ama import seed_ama

pytestmark = pytest.mark.integration

PLAZA = {"origin_lat": -13.16314, "origin_lon": -74.22436}
UNSCH = {"dest_lat": -13.14530, "dest_lon": -74.22180}  # Ciudad Universitaria, Av. Independencia


@pytest.fixture(scope="module")
def ama_client():
    get_settings.cache_clear()
    reset_engines()
    clear_graph_cache()
    Base.metadata.create_all(get_engine("write"))
    with session_factory("write")() as db:
        info = seed_ama(db, hours_back=1)
    from app.main import create_app

    with TestClient(create_app()) as c:
        c.info = info
        yield c
    Base.metadata.drop_all(get_engine("write"))
    reset_engines()
    clear_graph_cache()


def test_ama_network_routes_plaza_to_unsch(ama_client):
    assert ama_client.info["nodes"] > 4000 and ama_client.info["edges"] > 10000
    r = ama_client.get("/api/v1/routes", params={**PLAZA, **UNSCH, "mode": "dynamic"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert 1500 < body["distance_m"] < 5000  # ≈ 2 km en línea recta
    assert body["comparison"]["dynamic_eta_s"] <= body["comparison"]["static_eta_s"]
    assert any(e["name"] for e in body["edges"])  # recorre vías con nombre real


def test_risk_endpoint_real_onsv_data(ama_client):
    r = ama_client.get("/api/v1/risk")
    assert r.status_code == 200 and "max-age=3600" in r.headers["cache-control"]
    body = r.json()
    assert body["total_crashes"] == 42 and len(body["by_hour"]) == 24 and sum(body["by_hour"]) == 42
    assert sum(c["crashes"] for c in body["cells"]) == 42
    assert ama_client.get("/api/v1/risk", headers={"If-None-Match": r.headers["etag"]}).status_code == 304


def test_route_reports_fatal_crashes_nearby(ama_client):
    r = ama_client.get("/api/v1/routes", params={**PLAZA, **UNSCH}).json()
    assert isinstance(r["fatal_crashes_nearby"], int) and r["fatal_crashes_nearby"] >= 0
