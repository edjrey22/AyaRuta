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


def _cacheable_json(request: Request, payload: dict, max_age: int, s_maxage: int,
                    extra_headers: dict[str, str] | None = None) -> Response:
    """Serializa una sola vez, calcula el ETag sobre esos bytes y responde 304 si el cliente ya lo tiene.

    Las respuestas públicas grandes (mapa de calor, riesgo) se sirven sin revalidar el modelo de
    respuesta: el caso de uso ya produce la forma documentada en OpenAPI y la prueba de contrato lo verifica.
    """
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":"), default=str).encode()
    etag = '"' + hashlib.sha1(body).hexdigest() + '"'
    headers = {"ETag": etag, **(extra_headers or {}),
               "Cache-Control": f"public, max-age={max_age}, s-maxage={s_maxage}, stale-while-revalidate=30"}
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers=headers)
    return Response(content=body, media_type="application/json", headers=headers)


@router.get("/routes", response_model=RouteOut, summary="Calcular ruta dinámica o estática")
def get_route(origin_lat: float = LAT(), origin_lon: float = LON(), dest_lat: float = LAT(),
              dest_lon: float = LON(), mode: RouteMode = Query(RouteMode.DYNAMIC),
              depart_in_min: int = Query(0, ge=0, le=60), uc: PlanRoute = Depends(deps.plan_route),
              user: User | None = Depends(deps.current_user_optional)):
    return uc.execute(RouteQuery(origin_lat, origin_lon, dest_lat, dest_lon, mode, depart_in_min,
                                 user.id if user else None))


@router.get("/heatmap", response_model=HeatmapOut, summary="Mapa de calor H3 con Gi*")
def get_heatmap(request: Request, res: int = Query(10, ge=7, le=11),
                uc: BuildHeatmap = Depends(deps.build_heatmap)):
    data, hit = uc.execute(res)
    return _cacheable_json(request, data, 15, 60, {"X-Cache": "HIT" if hit else "MISS"})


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
def get_risk(request: Request, res: int = Query(8, ge=6, le=10),
             uc: GetRoadRisk = Depends(deps.road_risk)):
    # datos históricos: caché larga en el CDN
    return _cacheable_json(request, uc.execute(res), 3600, 86400)
