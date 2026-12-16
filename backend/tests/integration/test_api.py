import pytest

from tests.conftest import DEST, ORIGIN, _token

pytestmark = pytest.mark.integration


def test_health(client):
    assert client.get("/health/live").json() == {"status": "ok"}
    r = client.get("/health/ready").json()
    assert r["database"] == "ok" and r["cache"] == "ok"


def test_register_login_me_flow(client):
    body = {"email": "Ana@Mail.com", "full_name": "Ana Quispe", "password": "Clave#2027"}
    assert client.post("/api/v1/auth/register", json=body).status_code == 201
    assert client.post("/api/v1/auth/register", json=body).status_code == 409
    tok = client.post("/api/v1/auth/login", json={"email": "ana@mail.com", "password": "Clave#2027"})
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tok.json()['access_token']}"})
    assert me.json()["email"] == "ana@mail.com" and me.json()["role"] == "conductor"


def test_login_wrong_password(client):
    r = client.post("/api/v1/auth/login", json={"email": "operador@ayaruta.pe", "password": "x"})
    assert r.status_code == 401


def test_register_validation(client):
    r = client.post("/api/v1/auth/register", json={"email": "no-es-correo", "full_name": "A", "password": "1"})
    assert r.status_code == 422


def test_me_requires_token(client):
    assert client.get("/api/v1/auth/me").status_code == 401


def test_dynamic_route_is_not_slower_than_static(client):
    r = client.get("/api/v1/routes", params={**ORIGIN, **DEST, "mode": "dynamic"})
    assert r.status_code == 200
    d = r.json()
    assert d["origin_node"] == 1 and d["destination_node"] == 49
    assert d["path"][0] == {"lat": -13.16014, "lon": -74.22742}
    assert d["comparison"]["dynamic_eta_s"] <= d["comparison"]["static_eta_s"]
    assert d["eta_s"] >= d["free_flow_s"] and d["tti"] >= 1


def test_route_param_validation(client):
    r = client.get("/api/v1/routes", params={**ORIGIN, **DEST, "mode": "teleport"})
    assert r.status_code == 422
    assert client.get("/api/v1/routes", params={**ORIGIN, "dest_lat": 200, "dest_lon": 0}).status_code == 422


def test_route_logs_trip_and_stats(client):
    client.get("/api/v1/routes", params={**ORIGIN, **DEST, "mode": "dynamic"})
    client.get("/api/v1/routes", params={**ORIGIN, **DEST, "mode": "static"})
    s = client.get("/api/v1/stats", params={"mode": "dynamic"}).json()
    assert s["trips"] == 1 and s["mean_tti"] >= 1


def test_heatmap_cache_and_etag(client):
    r1 = client.get("/api/v1/heatmap")
    assert r1.status_code == 200 and r1.headers["x-cache"] == "MISS"
    assert "s-maxage=60" in r1.headers["cache-control"]
    r2 = client.get("/api/v1/heatmap")
    assert r2.headers["x-cache"] == "HIT"
    r3 = client.get("/api/v1/heatmap", headers={"If-None-Match": r1.headers["etag"]})
    assert r3.status_code == 304
    cells = r1.json()["cells"]
    assert cells and all(len(c["boundary"]) == 6 for c in cells)
    assert cells[0]["z"] >= cells[-1]["z"]


def test_hotspots(client):
    d = client.get("/api/v1/hotspots", params={"min_samples": 1}).json()
    assert d["clusters"] and all(c["mean_z"] >= 1.645 for c in d["clusters"])


def test_forecast_endpoint(client):
    d = client.get("/api/v1/edges/1/forecast").json()
    assert [f["horizon_min"] for f in d["forecasts"]] == [15, 30, 60]
    assert client.get("/api/v1/edges/99999/forecast").status_code == 404


def test_alert_requires_auth(client):
    assert client.post("/api/v1/alerts", json={"text": "Cierre total del Jr. Lima"}).status_code == 401


def test_alert_closure_changes_route_and_invalidates_cache(client, driver_headers):
    before = client.get("/api/v1/routes", params={**ORIGIN, **DEST}).json()
    client.get("/api/v1/heatmap")
    first_street = before["edges"][0]["name"]
    a = client.post("/api/v1/alerts", headers=driver_headers, json={
        "text": f"Cierre total de la {first_street} por pasacalle",
        "lat": before["path"][0]["lat"], "lon": before["path"][0]["lon"] + 0.0005})
    assert a.status_code == 201, a.text
    alert = a.json()
    assert alert["category"] == "cierre" and alert["severity"] == 1.0 and alert["status"] == "activa"
    after = client.get("/api/v1/routes", params={**ORIGIN, **DEST}).json()
    assert alert["edge_id"] not in [e["id"] for e in after["edges"]]
    assert after["alerts_avoided"] >= 1
    assert client.get("/api/v1/heatmap").headers["x-cache"] == "MISS"


def test_low_confidence_alert_is_pending_and_operator_validates(client, driver_headers, operator_headers):
    a = client.post("/api/v1/alerts", headers=driver_headers, json={"text": "algo raro pasa por aquí"}).json()
    assert a["status"] == "pendiente"
    r = client.patch(f"/api/v1/alerts/{a['id']}", headers=driver_headers, json={"status": "activa"})
    assert r.status_code == 403
    r = client.patch(f"/api/v1/alerts/{a['id']}", headers=operator_headers, json={"status": "descartada"})
    assert r.json()["status"] == "descartada"
    assert len(client.get("/api/v1/alerts", params={"status": "descartada"}).json()) == 1


def test_observation_ingest_requires_operator(client, driver_headers, operator_headers):
    body = {"items": [{"edge_id": 1, "volume_vph": 1500}]}
    assert client.post("/api/v1/observations", json=body, headers=driver_headers).status_code == 403
    assert client.post("/api/v1/observations", json=body, headers=operator_headers).json() == {"accepted": 1}
    bad = {"items": [{"edge_id": 99999, "volume_vph": 10}]}
    assert client.post("/api/v1/observations", json=bad, headers=operator_headers).status_code == 422


def test_favorites_crud(client, driver_headers):
    f = client.post("/api/v1/favorites", headers=driver_headers,
                    json={"label": "UNSCH", "lat": -13.1497, "lon": -74.2161}).json()
    assert client.get("/api/v1/favorites", headers=driver_headers).json()[0]["label"] == "UNSCH"
    assert client.delete(f"/api/v1/favorites/{f['id']}", headers=driver_headers).status_code == 204
    assert client.get("/api/v1/favorites", headers=driver_headers).json() == []


def test_metrics_endpoint(client):
    client.get("/health/live")
    assert "http_requests_total" in client.get("/metrics").text


def test_favorites_are_private_to_their_owner(client, driver_headers):
    """Spec 004: un conductor solo ve y borra sus propios favoritos (ajenos ⇒ 404)."""
    otro = {"Authorization": f"Bearer {_token(client, 'otra@ayaruta.pe', 'Otra#20270')}"}
    f = client.post("/api/v1/favorites", headers=driver_headers,
                    json={"label": "Casa", "lat": -13.16, "lon": -74.22}).json()
    assert client.get("/api/v1/favorites", headers=otro).json() == []
    assert client.delete(f"/api/v1/favorites/{f['id']}", headers=otro).status_code == 404
    assert len(client.get("/api/v1/favorites", headers=driver_headers).json()) == 1
