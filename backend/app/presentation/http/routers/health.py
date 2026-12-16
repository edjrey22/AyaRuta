from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.bootstrap import Container
from app.infrastructure.persistence.session import get_db
from app.presentation.http import deps

router = APIRouter(tags=["operación"])


@router.get("/health/live", summary="Sonda de vida (Kubernetes liveness)")
def live():
    return {"status": "ok"}


@router.get("/health/ready", summary="Sonda de disponibilidad (BD + caché)")
def ready(db: Session = Depends(get_db), c: Container = Depends(deps.container)):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "ok", "cache": "ok" if c.cache.healthy() else "degradado",
            "cache_stats": c.cache.stats()}
