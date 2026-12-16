import hashlib
import json

from fastapi import APIRouter, Depends, Query, Request, Response

from app.application.use_cases.forecast import ForecastEdge
from app.application.use_cases.heatmap import BuildHeatmap, FindHotspots
from app.application.use_cases.ingestion import GetTripStats
from app.application.use_cases.risk import GetRoadRisk
from app.application.use_cases.routing import PlanRoute, RouteQuery
from app.domain.entities import RouteMode, User
from app.presentation.http import deps
from app.presentation.http.schemas import ForecastOut, HeatmapOut, HotspotsOut, RiskOut, RouteOut, StatsOut

router = APIRouter(tags=["tráfico"])


def LAT():  # noqa: N802 - cada parámetro necesita su propia instancia de Query
    return Query(..., ge=-90, le=90)


def LON():  # noqa: N802
    return Query(..., ge=-180, le=180)


def _cdn_headers(response: Response, request: Request, payload: dict, max_age: int, s_maxage: int) -> bool:
    """ETag + Cache-Control con stale-while-revalidate para navegador y CDN. True si el cliente ya lo tiene."""
    etag = '"' + hashlib.sha1(json.dumps(payload, sort_keys=True, default=str).encode()).hexdigest() + '"'
    response.headers["ETag"] = etag
    response.headers["Cache-Control"] = f"public, max-age={max_age}, s-maxage={s_maxage}, stale-while-revalidate=30"
    return request.headers.get("if-none-match") == etag


@router.get("/routes", response_model=RouteOut, summary="Calcular ruta dinámica o estática")
def get_route(origin_lat: float = LAT(), origin_lon: float = LON(), dest_lat: float = LAT(),
              dest_lon: float = LON(), mode: RouteMode = Query(RouteMode.DYNAMIC),
              depart_in_min: int = Query(0, ge=0, le=60), uc: PlanRoute = Depends(deps.plan_route),
              user: User | None = Depends(deps.current_user_optional)):
    return uc.execute(RouteQuery(origin_lat, origin_lon, dest_lat, dest_lon, mode, depart_in_min,
                                 user.id if user else None))


@router.get("/heatmap", response_model=HeatmapOut, summary="Mapa de calor H3 con Gi*")
def get_heatmap(request: Request, response: Response, res: int = Query(10, ge=7, le=11),
                uc: BuildHeatmap = Depends(deps.build_heatmap)):
    data, hit = uc.execute(res)
    response.headers["X-Cache"] = "HIT" if hit else "MISS"
    if _cdn_headers(response, request, data, 15, 60):
        return Response(status_code=304, headers=dict(response.headers))
    return data


@router.get("/hotspots", response_model=HotspotsOut, summary="Puntos de saturación crítica (DBSCAN)")
def get_hotspots(eps_m: float = Query(250, gt=0, le=3000), min_samples: int = Query(2, ge=1, le=20),
                 uc: FindHotspots = Depends(deps.find_hotspots)):
    return uc.execute(eps_m, min_samples)


@router.get("/edges/{edge_id}/forecast", response_model=ForecastOut, summary="Pronóstico 15/30/60 min")
def get_forecast(edge_id: int, uc: ForecastEdge = Depends(deps.forecast_edge)):
    return uc.execute(edge_id)


@router.get("/stats", response_model=StatsOut, summary="Indicadores de eficiencia (variable dependiente)")
def stats(mode: RouteMode = Query(RouteMode.DYNAMIC), uc: GetTripStats = Depends(deps.trip_stats)):
    return uc.execute(mode)


@router.get("/risk", response_model=RiskOut, summary="Capa de riesgo vial (siniestros fatales del ONSV)")
def get_risk(request: Request, response: Response, res: int = Query(8, ge=6, le=10),
             uc: GetRoadRisk = Depends(deps.road_risk)):
    data = uc.execute(res)
    if _cdn_headers(response, request, data, 3600, 86400):  # datos históricos: caché larga en el CDN
        return Response(status_code=304, headers=dict(response.headers))
    return data
