"""Carga inicial de datos en una base vacía: `python -m app.infrastructure.seed`.

Se ejecuta una vez desde el pipeline de despliegue (no en cada arranque de la API).
"""
import logging

from app.infrastructure.config import get_settings
from app.infrastructure.persistence.base import Base
from app.infrastructure.persistence.session import get_engine, session_factory
from app.infrastructure.seed.ayacucho import seed
from app.infrastructure.seed.red_ama import seed_ama

logging.basicConfig(level=logging.INFO)

if __name__ == "__main__":
    s = get_settings()
    Base.metadata.create_all(get_engine("write"))
    with session_factory("write")() as db:
        print((seed_ama if s.seed_network == "ama" else seed)(db))
