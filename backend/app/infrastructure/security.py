"""Adaptadores de seguridad: hash de contraseñas con bcrypt y tokens JWT (puertos PasswordHasher y TokenService)."""
from __future__ import annotations

from datetime import UTC, datetime, timedelta

import bcrypt
from jose import JWTError, jwt


class BcryptPasswordHasher:
    def __init__(self, rounds: int = 10):
        self.rounds = rounds

    def hash(self, password: str) -> str:
        return bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=self.rounds)).decode()

    def verify(self, password: str, hashed: str) -> bool:
        try:
            return bcrypt.checkpw(password.encode(), hashed.encode())
        except ValueError:
            return False


class JwtTokenService:
    def __init__(self, secret: str, algorithm: str = "HS256", expire_minutes: int = 60 * 24):
        self.secret, self.algorithm, self.expire_minutes = secret, algorithm, expire_minutes

    def issue(self, subject: str, expires_minutes: int | None = None) -> str:
        exp = datetime.now(UTC) + timedelta(minutes=expires_minutes or self.expire_minutes)
        return jwt.encode({"sub": subject, "exp": exp}, self.secret, algorithm=self.algorithm)

    def subject_of(self, token: str) -> str | None:
        try:
            return jwt.decode(token, self.secret, algorithms=[self.algorithm]).get("sub")
        except JWTError:
            return None


class SystemClock:
    def now(self) -> datetime:
        return datetime.now(UTC)
