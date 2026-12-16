"""Errores del dominio y de los casos de uso.

No dependen de ningún framework: la capa de presentación los traduce a respuestas HTTP
(ver `app/presentation/http/errors.py`).
"""


class DomainError(Exception):
    code = "domain_error"

    def __init__(self, detail: str):
        super().__init__(detail)
        self.detail = detail


class NotFoundError(DomainError):
    code = "not_found"


class NoRouteError(DomainError):
    code = "no_route"


class ConflictError(DomainError):
    code = "conflict"


class InvalidInputError(DomainError):
    code = "invalid_input"


class UnauthorizedError(DomainError):
    code = "unauthorized"


class ForbiddenError(DomainError):
    code = "forbidden"
