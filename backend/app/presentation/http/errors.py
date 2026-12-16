"""Traducción de errores del dominio a respuestas HTTP (formato uniforme {code, detail})."""
from fastapi import Request
from fastapi.responses import JSONResponse

from app.domain import errors as e

STATUS = {
    e.NotFoundError: 404,
    e.NoRouteError: 422,
    e.InvalidInputError: 422,
    e.ConflictError: 409,
    e.UnauthorizedError: 401,
    e.ForbiddenError: 403,
}


def status_for(exc: e.DomainError) -> int:
    for cls in type(exc).__mro__:
        if cls in STATUS:
            return STATUS[cls]
    return 400


async def domain_error_handler(_: Request, exc: e.DomainError) -> JSONResponse:
    headers = {"WWW-Authenticate": "Bearer"} if isinstance(exc, e.UnauthorizedError) else None
    return JSONResponse(status_code=status_for(exc), content={"code": exc.code, "detail": exc.detail},
                        headers=headers)
