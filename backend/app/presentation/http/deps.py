"""Proveedores de dependencias para FastAPI: arman cada caso de uso con sus adaptadores.

Las rutas solo piden casos de uso ya construidos; no conocen SQLAlchemy, Redis ni JWT.
"""
from __future__ import annotations

from collections.abc import Callable

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.application.edge_states import EdgeStateService
from app.application.use_cases import alerts as uc_alerts
from app.application.use_cases import auth as uc_auth
from app.application.use_cases import favorites as uc_fav
from app.application.use_cases import forecast as uc_forecast
from app.application.use_cases import heatmap as uc_heatmap
from app.application.use_cases import ingestion as uc_ingest
from app.application.use_cases import risk as uc_risk
from app.application.use_cases import routing as uc_routing
from app.bootstrap import Container
from app.domain.entities import Role, User
from app.infrastructure.persistence import repositories as repo
from app.infrastructure.persistence.session import get_db, get_read_db
from app.infrastructure.semantic.ollama import build_extractor

bearer = HTTPBearer(auto_error=False)


def container(request: Request) -> Container:
    return request.app.state.container


# ---------- usuarios y sesión ----------
def resolve_user(c: Container = Depends(container), db: Session = Depends(get_db)) -> uc_auth.ResolveUser:
    return uc_auth.ResolveUser(repo.SqlUserRepository(db), c.tokens)


def current_user_optional(cred: HTTPAuthorizationCredentials | None = Depends(bearer),
                          uc: uc_auth.ResolveUser = Depends(resolve_user)) -> User | None:
    return uc.execute(cred.credentials if cred else None)


def current_user(user: User | None = Depends(current_user_optional)) -> User:
    return uc_auth.ensure_authenticated(user)


def require_role(*roles: Role) -> Callable[..., User]:
    def dep(user: User | None = Depends(current_user_optional)) -> User:
        return uc_auth.ensure_role(user, *roles)
    return dep


def register_driver(c: Container = Depends(container), db: Session = Depends(get_db)) -> uc_auth.RegisterDriver:
    return uc_auth.RegisterDriver(repo.SqlUserRepository(db), c.hasher)


def authenticate(c: Container = Depends(container), db: Session = Depends(get_db)) -> uc_auth.Authenticate:
    return uc_auth.Authenticate(repo.SqlUserRepository(db), c.hasher, c.tokens)


# ---------- favoritos ----------
def list_favorites(db: Session = Depends(get_db)) -> uc_fav.ListFavorites:
    return uc_fav.ListFavorites(repo.SqlFavoriteRepository(db))


def add_favorite(db: Session = Depends(get_db)) -> uc_fav.AddFavorite:
    return uc_fav.AddFavorite(repo.SqlFavoriteRepository(db))


def delete_favorite(db: Session = Depends(get_db)) -> uc_fav.DeleteFavorite:
    return uc_fav.DeleteFavorite(repo.SqlFavoriteRepository(db))


# ---------- tráfico ----------
def edge_states(c: Container = Depends(container), db: Session = Depends(get_db)) -> EdgeStateService:
    return EdgeStateService(repo.SqlRoadNetworkRepository(db), repo.SqlObservationRepository(db),
                            repo.SqlAlertRepository(db), c.cache, c.clock, c.params,
                            ttl_s=c.settings.cache_ttl_forecast_s, model=c.volume_model, weather=c.weather)


def plan_route(c: Container = Depends(container), db: Session = Depends(get_db),
               es: EdgeStateService = Depends(edge_states)) -> uc_routing.PlanRoute:
    return uc_routing.PlanRoute(repo.SqlRoadNetworkRepository(db), es, repo.SqlTripLogRepository(db), c.params,
                                c.crashes)


def build_heatmap(c: Container = Depends(container), db: Session = Depends(get_db),
                  es: EdgeStateService = Depends(edge_states)) -> uc_heatmap.BuildHeatmap:
    return uc_heatmap.BuildHeatmap(repo.SqlRoadNetworkRepository(db), es, c.cache, c.clock,
                                   ttl_s=c.settings.cache_ttl_heatmap_s)


def find_hotspots(c: Container = Depends(container),
                  hm: uc_heatmap.BuildHeatmap = Depends(build_heatmap)) -> uc_heatmap.FindHotspots:
    return uc_heatmap.FindHotspots(hm, c.settings.h3_resolution)


def forecast_edge(c: Container = Depends(container), db: Session = Depends(get_db),
                  es: EdgeStateService = Depends(edge_states)) -> uc_forecast.ForecastEdge:
    return uc_forecast.ForecastEdge(repo.SqlRoadNetworkRepository(db), es, c.clock, c.params)


def trip_stats(db: Session = Depends(get_read_db)) -> uc_ingest.GetTripStats:
    return uc_ingest.GetTripStats(repo.SqlTripLogRepository(db))


def ingest_observations(c: Container = Depends(container),
                        db: Session = Depends(get_db)) -> uc_ingest.IngestObservations:
    return uc_ingest.IngestObservations(repo.SqlRoadNetworkRepository(db), repo.SqlObservationRepository(db),
                                        c.cache)


def road_risk(c: Container = Depends(container)) -> uc_risk.GetRoadRisk:
    return uc_risk.GetRoadRisk(c.crashes)


# ---------- avisos ----------
def report_alert(c: Container = Depends(container), db: Session = Depends(get_db)) -> uc_alerts.ReportAlert:
    network = repo.SqlRoadNetworkRepository(db)
    gazetteer = network.street_names() or None
    extractor = build_extractor(c.settings.ollama_url, c.settings.ollama_model, gazetteer, c.classifier)
    return uc_alerts.ReportAlert(repo.SqlAlertRepository(db), network, extractor, c.cache, c.clock)


def list_alerts(db: Session = Depends(get_db)) -> uc_alerts.ListAlerts:
    return uc_alerts.ListAlerts(repo.SqlAlertRepository(db))


def change_alert_status(c: Container = Depends(container),
                        db: Session = Depends(get_db)) -> uc_alerts.ChangeAlertStatus:
    return uc_alerts.ChangeAlertStatus(repo.SqlAlertRepository(db), c.cache)
