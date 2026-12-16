"""Motores y sesiones con separación lectura/escritura (réplicas de lectura).

- `get_db`   -> sesión sobre la primaria (escrituras y lecturas que requieren consistencia).
- `get_read_db` -> sesión sobre la réplica (consultas pesadas: mapas de calor, historiales).
"""
from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.infrastructure.config import get_settings

_engines: dict[str, Engine] = {}
_factories: dict[str, sessionmaker] = {}


def _make_engine(url: str) -> Engine:
    s = get_settings()
    if url.startswith("sqlite"):
        from sqlalchemy.pool import StaticPool

        kw = {"connect_args": {"check_same_thread": False}}
        if ":memory:" in url or url.endswith("sqlite://"):
            kw["poolclass"] = StaticPool
        eng = create_engine(url, **kw)

        @event.listens_for(eng, "connect")
        def _fk_on(dbapi_conn, _):  # pragma: no cover - trivial
            dbapi_conn.execute("PRAGMA foreign_keys=ON")

        return eng
    # PostgreSQL: pool dimensionado por réplica; PgBouncer multiplexa las conexiones reales.
    # Con el pooler de Supabase/PgBouncer en modo transacción no se pueden usar sentencias preparadas.
    connect_args = {"prepare_threshold": None} if s.db_transaction_pooler else {}
    return create_engine(
        url,
        pool_size=s.db_pool_size,
        max_overflow=s.db_max_overflow,
        pool_pre_ping=True,
        pool_recycle=1800,
        connect_args=connect_args,
    )


def get_engine(role: str = "write") -> Engine:
    s = get_settings()
    url = s.database_url if role == "write" else (s.database_read_url or s.database_url)
    if role == "read" and url == s.database_url:
        role = "write"
    if role not in _engines:
        _engines[role] = _make_engine(url)
        _factories[role] = sessionmaker(bind=_engines[role], autoflush=False, expire_on_commit=False)
    return _engines[role]


def session_factory(role: str = "write") -> sessionmaker:
    get_engine(role)
    s = get_settings()
    if role == "read" and not s.database_read_url:
        role = "write"
    return _factories[role]


def reset_engines() -> None:
    for e in _engines.values():
        e.dispose()
    _engines.clear()
    _factories.clear()


def get_db() -> Iterator[Session]:
    db = session_factory("write")()
    try:
        yield db
    finally:
        db.close()


def get_read_db() -> Iterator[Session]:
    db = session_factory("read")()
    try:
        yield db
    finally:
        db.close()
