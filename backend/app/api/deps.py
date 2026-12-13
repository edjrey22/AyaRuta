from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.security import decode_token
from app.db.session import get_db
from app.models import User
from app.services.cache import Cache
from app.services.traffic import TrafficService

bearer = HTTPBearer(auto_error=False)


def get_cache(request: Request) -> Cache:
    return request.app.state.cache


def get_traffic(db: Session = Depends(get_db), cache: Cache = Depends(get_cache),
                settings: Settings = Depends(get_settings)) -> TrafficService:
    return TrafficService(db, cache, settings)


def current_user_optional(cred: HTTPAuthorizationCredentials | None = Depends(bearer),
                          db: Session = Depends(get_db)) -> User | None:
    if not cred:
        return None
    sub = decode_token(cred.credentials)
    if not sub:
        return None
    return db.get(User, int(sub))


def current_user(user: User | None = Depends(current_user_optional)) -> User:
    if user is None or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Token inválido o ausente",
                            headers={"WWW-Authenticate": "Bearer"})
    return user


def require_role(*roles: str):
    def dep(user: User = Depends(current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Permiso insuficiente")
        return user
    return dep
