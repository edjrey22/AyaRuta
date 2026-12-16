"""Casos de uso de cuentas y sesión (spec 004)."""
from __future__ import annotations

from dataclasses import dataclass

from app.application.ports import PasswordHasher, TokenService, UserRepository
from app.domain.entities import Role, User
from app.domain.errors import ConflictError, ForbiddenError, UnauthorizedError


@dataclass(frozen=True)
class RegisterCommand:
    email: str
    full_name: str
    password: str


class RegisterDriver:
    def __init__(self, users: UserRepository, hasher: PasswordHasher):
        self.users, self.hasher = users, hasher

    def execute(self, cmd: RegisterCommand) -> User:
        email = cmd.email.lower()
        if self.users.get_by_email(email):
            raise ConflictError("El correo ya está registrado")
        return self.users.add(User(email=email, full_name=cmd.full_name,
                                   password_hash=self.hasher.hash(cmd.password)))


class Authenticate:
    def __init__(self, users: UserRepository, hasher: PasswordHasher, tokens: TokenService):
        self.users, self.hasher, self.tokens = users, hasher, tokens

    def execute(self, email: str, password: str) -> str:
        u = self.users.get_by_email(email.lower())
        if not u or not u.is_active or not self.hasher.verify(password, u.password_hash):
            raise UnauthorizedError("Credenciales incorrectas")
        return self.tokens.issue(str(u.id))


class ResolveUser:
    """Obtiene el usuario de un token; None si no hay token válido."""

    def __init__(self, users: UserRepository, tokens: TokenService):
        self.users, self.tokens = users, tokens

    def execute(self, token: str | None) -> User | None:
        sub = self.tokens.subject_of(token) if token else None
        if not sub or not sub.isdigit():
            return None
        return self.users.get(int(sub))


def ensure_authenticated(user: User | None) -> User:
    if user is None or not user.is_active:
        raise UnauthorizedError("Token inválido o ausente")
    return user


def ensure_role(user: User | None, *roles: Role) -> User:
    u = ensure_authenticated(user)
    if not u.can(*roles):
        raise ForbiddenError("Permiso insuficiente")
    return u
