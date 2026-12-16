"""Punto de entrada de la API AyaRuta (FastAPI, sin estado => escalado horizontal).

Capas (arquitectura limpia, las dependencias apuntan hacia adentro):
    presentation/http  ->  application (casos de uso + puertos)  ->  domain (entidades y algoritmos)
    infrastructure (SQLAlchemy, Redis, bcrypt/JWT, Ollama) implementa los puertos de application.
`bootstrap.Container` es la raíz de composición.
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import PlainTextResponse
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

from app import __version__
from app.bootstrap import Container
from app.domain.errors import DomainError
from app.infrastructure.config import get_settings
from app.infrastructure.persistence.base import Base
from app.infrastructure.persistence.session import get_engine, session_factory
from app.presentation.http import middleware
from app.presentation.http.errors import domain_error_handler
from app.presentation.http.routers import alerts, auth, favorites, health, ingestion, traffic

log = logging.getLogger("ayaruta")


@asynccontextmanager
async def lifespan(app: FastAPI):
    s = app.state.container.settings
    Base.metadata.create_all(get_engine("write"))
    if s.seed_on_startup:
        from app.infrastructure.seed.ayacucho import seed
        from app.infrastructure.seed.red_ama import seed_ama

        loader = seed_ama if s.seed_network == "ama" else seed
        with session_factory("write")() as db:
            log.info("semilla: %s", loader(db))
    yield


def create_app() -> FastAPI:
    s = get_settings()
    app = FastAPI(
        title=s.app_name, version=__version__, lifespan=lifespan,
        description="Sistema inteligente de rutas vehiculares para la evasión de tráfico mediante "
                    "mapas de calor e IA semántica (Área Metropolitana de Ayacucho).",
        docs_url="/docs", openapi_url="/openapi.json",
    )
    app.state.container = Container.build(s)
    app.add_middleware(GZipMiddleware, minimum_size=1024, compresslevel=5)  # nivel 9 cuesta CPU sin ganar tamaño
    app.add_middleware(CORSMiddleware, allow_origins=s.cors_origins, allow_methods=["*"], allow_headers=["*"])
    app.add_exception_handler(DomainError, domain_error_handler)
    middleware.install(app)

    api = "/api/v1"
    for r in (auth.router, traffic.router, alerts.router, favorites.router, ingestion.router):
        app.include_router(r, prefix=api)
    app.include_router(health.router)

    @app.get("/metrics", include_in_schema=False)
    def metrics():
        return PlainTextResponse(generate_latest(), media_type=CONTENT_TYPE_LATEST)

    return app


app = create_app()
