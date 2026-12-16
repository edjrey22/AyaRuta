"""Middleware HTTP transversal: limitador de tasa por IP y métricas Prometheus."""
from __future__ import annotations

import time

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from prometheus_client import Counter, Histogram

REQS = Counter("http_requests_total", "Peticiones HTTP", ["method", "path", "status"])
LAT = Histogram("http_request_duration_seconds", "Latencia HTTP", ["method", "path"],
                buckets=(0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5))


def client_ip(request: Request) -> str:
    ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "-")
    return ip.split(",")[0].strip()


def install(app: FastAPI) -> None:
    @app.middleware("http")
    async def observe(request: Request, call_next):
        c = request.app.state.container
        limit = c.settings.rate_limit_per_minute
        if limit and request.url.path.startswith("/api/"):
            # ventana fija de 60 s apoyada en la caché compartida (válido con varias réplicas)
            n = c.cache.count_in_window(f"rl:{client_ip(request)}:{int(time.time() // 60)}", 60)
            if n > limit:
                return JSONResponse({"code": "rate_limited", "detail": "Demasiadas peticiones"},
                                    status_code=429, headers={"Retry-After": "60"})
        t = time.perf_counter()
        resp = await call_next(request)
        path = getattr(request.scope.get("route"), "path", "otro")
        LAT.labels(request.method, path).observe(time.perf_counter() - t)
        REQS.labels(request.method, path, resp.status_code).inc()
        resp.headers["X-Response-Time-ms"] = f"{(time.perf_counter() - t) * 1000:.1f}"
        return resp
