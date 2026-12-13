"""Errores de dominio con formato uniforme (RFC 7807 simplificado)."""
from fastapi import Request
from fastapi.responses import JSONResponse


class DomainError(Exception):
    status_code = 400
    code = "domain_error"

    def __init__(self, detail: str):
        super().__init__(detail)
        self.detail = detail


class NotFoundError(DomainError):
    status_code = 404
    code = "not_found"


class NoRouteError(DomainError):
    status_code = 422
    code = "no_route"


class ConflictError(DomainError):
    status_code = 409
    code = "conflict"


async def domain_error_handler(_: Request, exc: DomainError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"code": exc.code, "detail": exc.detail})
