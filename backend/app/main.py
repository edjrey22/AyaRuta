"""Punto de entrada de la API AyaRuta (FastAPI, sin estado => escalado horizontal)."""
import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Histogram, generate_latest

from app import __version__
from app.api.v1 import alerts, auth, misc, traffic
from app.core.config import get_settings
from app.core.errors import DomainError, domain_error_handler
from app.db.base import Base
from app.db.session import get_engine, session_factory
from app.services.cache import Cache

log = logging.getLogger("ayaruta")
REQS = Counter("http_requests_total", "Peticiones HTTP", ["method", "path", "status"])
LAT = Histogram("http_request_duration_seconds", "Latencia HTTP", ["method", "path"],
                buckets=(0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5))


@asynccontextmanager
async def lifespan(app: FastAPI):
    s = get_settings()
    Base.metadata.create_all(get_engine("write"))
    if s.seed_on_startup:
        from app.seed.ayacucho import seed
        from app.seed.red_ama import seed_ama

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
    app.state.cache = Cache.from_url(s.redis_url)
    app.state.rate = {}
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(CORSMiddleware, allow_origins=s.cors_origins, allow_methods=["*"],
                       allow_headers=["*"])
    app.add_exception_handler(DomainError, domain_error_handler)

    @app.middleware("http")
    async def observe(request: Request, call_next):
        # Limitador de tasa por IP (ventana fija de 60 s) apoyado en la caché compartida
        if s.rate_limit_per_minute and request.url.path.startswith("/api/"):
            ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "-")
            ip = ip.split(",")[0].strip()
            key = f"ayaruta:rl:{ip}:{int(time.time() // 60)}"
            try:
                n = app.state.cache.backend.incr(key)
                if n == 1 and hasattr(app.state.cache.backend, "expire"):
                    app.state.cache.backend.expire(key, 61)
            except Exception:  # noqa: BLE001
                n = 0
            if n > s.rate_limit_per_minute:
                return JSONResponse({"code": "rate_limited", "detail": "Demasiadas peticiones"},
                                    status_code=429, headers={"Retry-After": "60"})
        t = time.perf_counter()
        resp = await call_next(request)
        route = request.scope.get("route")
        path = getattr(route, "path", "otro")
        LAT.labels(request.method, path).observe(time.perf_counter() - t)
        REQS.labels(request.method, path, resp.status_code).inc()
        resp.headers["X-Response-Time-ms"] = f"{(time.perf_counter() - t) * 1000:.1f}"
        return resp

    api = "/api/v1"
    app.include_router(auth.router, prefix=api)
    app.include_router(traffic.router, prefix=api)
    app.include_router(alerts.router, prefix=api)
    app.include_router(misc.router, prefix=api)
    app.include_router(misc.health)

    @app.get("/metrics", include_in_schema=False)
    def metrics():
        return PlainTextResponse(generate_latest(), media_type=CONTENT_TYPE_LATEST)

    return app


app = create_app()
