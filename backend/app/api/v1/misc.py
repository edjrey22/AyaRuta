from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.api.deps import current_user, get_cache, require_role
from app.db.session import get_db
from app.models import Edge, Favorite, TrafficObservation, User
from app.schemas import FavoriteIn, FavoriteOut, ObservationBatchIn
from app.services.cache import Cache

router = APIRouter()


@router.post("/observations", status_code=202, tags=["ingesta (M1/M2)"],
             summary="Ingesta por lotes de conteos del módulo de visión o de SUMO")
def ingest(body: ObservationBatchIn, db: Session = Depends(get_db), cache: Cache = Depends(get_cache),
           _: User = Depends(require_role("operador", "admin"))):
    ids = {i for (i,) in db.execute(select(Edge.id))}
    bad = [o.edge_id for o in body.items if o.edge_id not in ids]
    if bad:
        raise HTTPException(422, f"Aristas inexistentes: {sorted(set(bad))[:10]}")
    now = datetime.now(UTC)
    db.add_all([TrafficObservation(edge_id=o.edge_id, volume_vph=o.volume_vph, speed_kmh=o.speed_kmh,
                                   observed_at=o.observed_at or now, source=o.source) for o in body.items])
    db.commit()
    cache.invalidate("edgestate")
    cache.invalidate("heatmap")
    return {"accepted": len(body.items)}


@router.get("/favorites", response_model=list[FavoriteOut], tags=["favoritos"])
def list_favorites(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return list(db.scalars(select(Favorite).where(Favorite.user_id == user.id)))


@router.post("/favorites", response_model=FavoriteOut, status_code=201, tags=["favoritos"])
def add_favorite(body: FavoriteIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    f = Favorite(user_id=user.id, **body.model_dump())
    db.add(f)
    db.commit()
    db.refresh(f)
    return f


@router.delete("/favorites/{fav_id}", status_code=204, tags=["favoritos"])
def delete_favorite(fav_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    f = db.get(Favorite, fav_id)
    if not f or f.user_id != user.id:
        raise HTTPException(404, "Favorito no encontrado")
    db.delete(f)
    db.commit()


health = APIRouter(tags=["operación"])


@health.get("/health/live")
def live():
    return {"status": "ok"}


@health.get("/health/ready")
def ready(db: Session = Depends(get_db), cache: Cache = Depends(get_cache)):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "ok", "cache": "ok" if cache.healthy() else "degradado",
            "cache_stats": cache.stats()}
