from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import current_user, get_cache, require_role
from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.models import Alert, Edge, Node, User
from app.schemas import AlertIn, AlertOut, AlertStatusIn
from app.services.cache import Cache
from app.services.routing import haversine_m
from app.services.semantic import build_extractor, normalize

router = APIRouter(prefix="/alerts", tags=["alertas (IA semántica)"])


def _locate_edge(db: Session, location_text: str, lat: float | None, lon: float | None) -> Edge | None:
    """Georreferencia el aviso: por nombre de vía (gazetteer) o por coordenadas reportadas."""
    edges = list(db.scalars(select(Edge)))
    nodes = {n.id: n for n in db.scalars(select(Node))}
    cand = [e for e in edges if location_text and normalize(e.name) == normalize(location_text)]
    if not cand:
        cand = edges
    if lat is None or lon is None:
        return cand[len(cand) // 2] if location_text and cand is not edges else None

    def dist(e: Edge) -> float:
        a, b = nodes[e.source_id], nodes[e.target_id]
        return haversine_m(lat, lon, (a.lat + b.lat) / 2, (a.lon + b.lon) / 2)

    return min(cand, key=dist)


@router.post("", response_model=AlertOut, status_code=201, summary="Reportar aviso en texto libre")
def create_alert(body: AlertIn, request: Request, db: Session = Depends(get_db),
                 cache: Cache = Depends(get_cache), user: User = Depends(current_user),
                 s: Settings = Depends(get_settings)):
    now = datetime.now(UTC)
    parsed = build_extractor(s.ollama_url, s.ollama_model).extract(body.text, now)
    edge = _locate_edge(db, parsed.location_text, body.lat, body.lon)
    a = Alert(raw_text=body.text, category=parsed.category, severity=parsed.severity,
              location_text=parsed.location_text or (edge.name if edge else ""),
              edge_id=edge.id if edge else None, lat=body.lat, lon=body.lon,
              # se persiste siempre en UTC (la BD no debe depender de la zona horaria del servidor)
              starts_at=(parsed.starts_at or now).astimezone(UTC),
              ends_at=parsed.ends_at.astimezone(UTC) if parsed.ends_at else None,
              confidence=parsed.confidence,
              # los avisos de baja confianza quedan pendientes de validación por un operador
              status="activa" if parsed.confidence >= 0.5 and edge else "pendiente",
              source=parsed.extractor, created_by=user.id)
    db.add(a)
    db.commit()
    db.refresh(a)
    for ns in ("edgestate", "heatmap"):
        cache.invalidate(ns)
    return a


@router.get("", response_model=list[AlertOut], summary="Listar avisos")
def list_alerts(status: str | None = Query(None, pattern="^(pendiente|activa|expirada|descartada)$"),
                limit: int = Query(50, ge=1, le=200), db: Session = Depends(get_db)):
    q = select(Alert).order_by(Alert.created_at.desc()).limit(limit)
    if status:
        q = q.where(Alert.status == status)
    return list(db.scalars(q))


@router.patch("/{alert_id}", response_model=AlertOut, summary="Validar o cerrar un aviso (operador)")
def update_status(alert_id: int, body: AlertStatusIn, db: Session = Depends(get_db),
                  cache: Cache = Depends(get_cache), _: User = Depends(require_role("operador", "admin"))):
    a = db.get(Alert, alert_id)
    if not a:
        raise HTTPException(404, "Aviso no encontrado")
    a.status = body.status
    db.commit()
    db.refresh(a)
    for ns in ("edgestate", "heatmap"):
        cache.invalidate(ns)
    return a
