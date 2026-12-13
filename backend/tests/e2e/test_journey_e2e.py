"""E2E de API: recorre el viaje completo de un conductor contra un servidor REAL en ejecución.

Ejecutar:  E2E_BASE_URL=http://localhost:8000 pytest -m e2e tests/e2e
(En CI se levanta con docker compose antes de correr estas pruebas.)
"""
import os
import uuid

import httpx
import pytest

pytestmark = pytest.mark.e2e
BASE = os.getenv("E2E_BASE_URL")
skip = pytest.mark.skipif(not BASE, reason="definir E2E_BASE_URL para ejecutar E2E")


@skip
def test_driver_journey_end_to_end():
    with httpx.Client(base_url=BASE, timeout=10) as c:
        # 1. el servicio está disponible
        assert c.get("/health/ready").json()["database"] == "ok"
        # 2. registro + inicio de sesión
        email = f"e2e-{uuid.uuid4().hex[:8]}@ayaruta.pe"
        body = {"email": email, "full_name": "Conductor E2E", "password": "E2e#Ayacucho1"}
        assert c.post("/api/v1/auth/register", json=body).status_code == 201
        tok = c.post("/api/v1/auth/login", json={"email": email, "password": "E2e#Ayacucho1"}).json()["access_token"]
        h = {"Authorization": f"Bearer {tok}"}
        # 3. ver el mapa de calor y los puntos críticos
        hm = c.get("/api/v1/heatmap")
        assert hm.status_code == 200 and hm.json()["cells"]
        assert c.get("/api/v1/hotspots").status_code == 200
        # 4. planificar ruta: Mariscal Cáceres/Independencia -> Ramón Castilla/Cusco
        q = {"origin_lat": -13.16014, "origin_lon": -74.22742, "dest_lat": -13.16614, "dest_lon": -74.2213}
        r1 = c.get("/api/v1/routes", params=q, headers=h).json()
        assert r1["comparison"]["dynamic_eta_s"] <= r1["comparison"]["static_eta_s"]
        # 5. reportar un cierre sobre la primera vía de la ruta
        first = r1["edges"][0]
        a = c.post("/api/v1/alerts", headers=h, json={
            "text": f"Cierre total de la {first['name']} por pasacalle desde las 8 am hasta las 11 pm",
            "lat": r1["path"][0]["lat"], "lon": r1["path"][0]["lon"] + 0.0005}).json()
        assert a["category"] == "cierre"
        # 6. recalcular: la ruta ya no usa la arista cerrada
        r2 = c.get("/api/v1/routes", params=q, headers=h).json()
        if a["status"] == "activa":
            assert a["edge_id"] not in [e["id"] for e in r2["edges"]]
        # 7. guardar destino favorito
        assert c.post("/api/v1/favorites", headers=h,
                      json={"label": "Casa", "lat": -13.16614, "lon": -74.2213}).status_code == 201
        assert len(c.get("/api/v1/favorites", headers=h).json()) == 1
