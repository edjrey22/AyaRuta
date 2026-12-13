import hashlib
import json

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import current_user_optional, get_traffic
from app.db.session import get_read_db
from app.models import TripLog, User
from app.schemas import ForecastOut, HeatmapOut, HotspotsOut, RouteOut, StatsOut
from app.services.traffic import TrafficService

router = APIRouter(tags=["tráfico"])


def LAT():  # noqa: N802 - cada parámetro necesita su propia instancia de Query
    return Query(..., ge=-90, le=90)


def LON():  # noqa: N802
    return Query(..., ge=-180, le=180)


def _cdn_headers(response: Response, request: Request, payload: dict, max_age: int, s_maxage: int):
    """Cabeceras para caché HTTP en navegador/CDN: ETag + Cache-Control con SWR."""
    etag = '"' + hashlib.sha1(json.dumps(payload, sort_keys=True, default=str).encode()).hexdigest() + '"'
    response.headers["ETag"] = etag
    response.headers["Cache-Control"] = (
        f"public, max-age={max_age}, s-maxage={s_maxage}, stale-while-revalidate=30"
    )
    return request.headers.get("if-none-match") == etag


@router.get("/routes", response_model=RouteOut, summary="Calcular ruta estática o dinámica")
def get_route(
    origin_lat: float = LAT(), origin_lon: float = LON(), dest_lat: float = LAT(), dest_lon: float = LON(),
    mode: str = Query("dynamic", pattern="^(dynamic|static)$"),
    depart_in_min: int = Query(0, ge=0, le=60),
    svc: TrafficService = Depends(get_traffic), user: User | None = Depends(current_user_optional),
):
    return svc.route(origin_lat, origin_lon, dest_lat, dest_lon, mode, depart_in_min,
                     user.id if user else None)


@router.get("/heatmap", response_model=HeatmapOut, summary="Mapa de calor H3 con Gi*")
def get_heatmap(request: Request, response: Response,
                res: int = Query(10, ge=7, le=11), svc: TrafficService = Depends(get_traffic)):
    data, hit = svc.heatmap(res)
    response.headers["X-Cache"] = "HIT" if hit else "MISS"
    if _cdn_headers(response, request, data, 15, 60):
        return Response(status_code=304, headers=dict(response.headers))
    return data


@router.get("/hotspots", response_model=HotspotsOut, summary="Puntos de saturación crítica (DBSCAN)")
def get_hotspots(eps_m: float = Query(250, gt=0, le=3000), min_samples: int = Query(2, ge=1, le=20),
                 svc: TrafficService = Depends(get_traffic)):
    return svc.hotspots(eps_m, min_samples)


@router.get("/edges/{edge_id}/forecast", response_model=ForecastOut, summary="Pronóstico 15/30/60 min")
def get_forecast(edge_id: int, svc: TrafficService = Depends(get_traffic)):
    return svc.forecast_for_edge(edge_id)


@router.get("/stats", response_model=StatsOut, summary="Indicadores de eficiencia (variable dependiente)")
def stats(mode: str = Query("dynamic", pattern="^(dynamic|static)$"), db: Session = Depends(get_read_db)):
    q = select(func.count(TripLog.id), func.avg(TripLog.eta_s), func.avg(TripLog.eta_s / TripLog.free_flow_s),
               func.avg(TripLog.saturated_pct), func.avg(TripLog.compute_ms)).where(TripLog.mode == mode)
    n, eta, tti, sat, ms = db.execute(q).one()
    return StatsOut(trips=n or 0, mean_eta_s=round(eta or 0, 1), mean_tti=round(tti or 0, 3),
                    mean_saturated_pct=round(sat or 0, 1), mean_compute_ms=round(ms or 0, 2))
