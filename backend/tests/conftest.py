import os

os.environ.setdefault("AYARUTA_DATABASE_URL", "sqlite://")
os.environ["AYARUTA_ENVIRONMENT"] = "test"
os.environ["AYARUTA_SEED_ON_STARTUP"] = "false"
os.environ["AYARUTA_RATE_LIMIT_PER_MINUTE"] = "0"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.infrastructure.config import get_settings  # noqa: E402
from app.infrastructure.persistence.base import Base  # noqa: E402
from app.infrastructure.persistence.repositories import clear_graph_cache  # noqa: E402
from app.infrastructure.persistence.session import get_engine, reset_engines, session_factory  # noqa: E402
from app.infrastructure.seed.ayacucho import seed  # noqa: E402

ORIGIN = {"origin_lat": -13.16014, "origin_lon": -74.22742}  # Av. Mariscal Cáceres / Av. Independencia
DEST = {"dest_lat": -13.16614, "dest_lon": -74.2213}  # Av. Ramón Castilla / Av. Cusco


@pytest.fixture()
def client():
    get_settings.cache_clear()
    reset_engines()
    clear_graph_cache()
    Base.metadata.create_all(get_engine("write"))
    with session_factory("write")() as db:
        seed(db, hours_back=6, step_min=60)  # crea también operador@ayaruta.pe / Operador#2027
    from app.main import create_app

    with TestClient(create_app()) as c:
        yield c
    Base.metadata.drop_all(get_engine("write"))
    reset_engines()
    clear_graph_cache()


def _token(c: TestClient, email: str, password: str, name: str = "Conductor") -> str:
    c.post("/api/v1/auth/register", json={"email": email, "full_name": name, "password": password})
    r = c.post("/api/v1/auth/login", json={"email": email, "password": password})
    return r.json()["access_token"]


@pytest.fixture()
def driver_headers(client):
    return {"Authorization": f"Bearer {_token(client, 'conductor@ayaruta.pe', 'Conductor#2027')}"}


@pytest.fixture()
def operator_headers(client):
    r = client.post("/api/v1/auth/login", json={"email": "operador@ayaruta.pe", "password": "Operador#2027"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}
