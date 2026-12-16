"""Casos de uso probados con dobles en memoria: no necesitan base de datos, Redis ni HTTP.

Muestran la inversión de dependencias: la lógica de aplicación solo conoce los puertos.
"""
from datetime import UTC, datetime

import pytest

from app.application.use_cases.alerts import ChangeAlertStatus, ReportAlert, ReportAlertCommand
from app.application.use_cases.auth import Authenticate, RegisterCommand, RegisterDriver, ensure_role
from app.application.use_cases.favorites import DeleteFavorite
from app.application.use_cases.ingestion import IngestObservations
from app.domain.entities import AlertStatus, Favorite, Observation, Role, User
from app.domain.errors import ConflictError, ForbiddenError, InvalidInputError, NotFoundError, UnauthorizedError
from app.domain.semantic.extraction import RuleBasedExtractor
from app.domain.traffic.routing import GEdge, GNode, RoadGraph

pytestmark = pytest.mark.unit
NOW = datetime(2026, 12, 16, 15, 0, tzinfo=UTC)


class FakeClock:
    def now(self):
        return NOW


class FakeCache:
    def __init__(self):
        self.invalidated = []

    def get_or_set(self, ns, parts, ttl_s, compute):
        return compute(), False

    def invalidate(self, ns):
        self.invalidated.append(ns)


class PlainHasher:
    def hash(self, p):
        return "h:" + p

    def verify(self, p, h):
        return h == "h:" + p


class FakeTokens:
    def issue(self, sub):
        return "tok-" + sub

    def subject_of(self, t):
        return t[4:] if t.startswith("tok-") else None


class MemUsers:
    def __init__(self):
        self.rows: dict[int, User] = {}

    def get(self, uid):
        return self.rows.get(uid)

    def get_by_email(self, email):
        return next((u for u in self.rows.values() if u.email == email), None)

    def add(self, u):
        u.id = len(self.rows) + 1
        self.rows[u.id] = u
        return u


class MemFavorites:
    def __init__(self, favs):
        self.rows = {f.id: f for f in favs}

    def get(self, fid):
        return self.rows.get(fid)

    def delete(self, fid):
        self.rows.pop(fid)


class MemAlerts:
    def __init__(self):
        self.rows = {}

    def add(self, a):
        a.id = len(self.rows) + 1
        self.rows[a.id] = a
        return a

    def set_status(self, aid, st):
        a = self.rows.get(aid)
        if a:
            a.status = st
        return a


class OneStreetNetwork:
    def __init__(self):
        g = RoadGraph()
        g.add_node(GNode(1, -13.160, -74.225))
        g.add_node(GNode(2, -13.161, -74.225))
        g.add_edge(GEdge(10, 1, 2, 110, 25, 600, "Jirón Libertad", "x"))
        self.g = g

    def load_graph(self):
        return self.g

    def edge_ids(self):
        return set(self.g.edges)


class MemObservations:
    def __init__(self):
        self.items = []

    def add_many(self, items):
        self.items += list(items)
        return len(items)


def test_register_rejects_duplicate_email_case_insensitive():
    users = MemUsers()
    uc = RegisterDriver(users, PlainHasher())
    u = uc.execute(RegisterCommand("Ana@Mail.pe", "Ana", "Clave#2027"))
    assert u.email == "ana@mail.pe" and u.role == Role.DRIVER and u.password_hash == "h:Clave#2027"
    with pytest.raises(ConflictError):
        uc.execute(RegisterCommand("ana@mail.pe", "Otra", "Clave#2027"))


def test_authenticate_issues_token_or_rejects():
    users = MemUsers()
    users.add(User("ana@mail.pe", "Ana", "h:Clave#2027"))
    uc = Authenticate(users, PlainHasher(), FakeTokens())
    assert uc.execute("ANA@mail.pe", "Clave#2027") == "tok-1"
    with pytest.raises(UnauthorizedError):
        uc.execute("ana@mail.pe", "mala")


def test_role_policy():
    op = User("o@x.pe", "Op", "h", role=Role.OPERATOR, id=1)
    assert ensure_role(op, Role.OPERATOR) is op
    with pytest.raises(ForbiddenError):
        ensure_role(User("c@x.pe", "C", "h", id=2), Role.OPERATOR)
    with pytest.raises(UnauthorizedError):
        ensure_role(None, Role.OPERATOR)


def test_delete_foreign_favorite_is_not_found():
    favs = MemFavorites([Favorite(user_id=1, label="Casa", lat=0, lon=0, id=5)])
    with pytest.raises(NotFoundError):
        DeleteFavorite(favs).execute(user_id=2, fav_id=5)
    DeleteFavorite(favs).execute(user_id=1, fav_id=5)
    assert favs.rows == {}


def test_report_alert_locates_real_street_and_invalidates_cache():
    cache, alerts = FakeCache(), MemAlerts()
    uc = ReportAlert(alerts, OneStreetNetwork(), RuleBasedExtractor(["Jirón Libertad"]), cache, FakeClock())
    a = uc.execute(ReportAlertCommand("Cierre total del Jr. Libertad por obras desde las 4 pm", user_id=1))
    assert a.edge_id == 10 and a.category in {"cierre", "obra"} and a.status == AlertStatus.ACTIVE
    assert set(cache.invalidated) == {"edgestate", "heatmap"}


def test_unlocated_alert_waits_for_operator():
    uc = ReportAlert(MemAlerts(), OneStreetNetwork(), RuleBasedExtractor(["Jirón Libertad"]), FakeCache(),
                     FakeClock())
    a = uc.execute(ReportAlertCommand("Hay mucho tráfico por algún lado de la ciudad", user_id=1))
    assert a.edge_id is None and a.status == AlertStatus.PENDING


def test_change_status_of_missing_alert():
    with pytest.raises(NotFoundError):
        ChangeAlertStatus(MemAlerts(), FakeCache()).execute(99, AlertStatus.ACTIVE)


def test_ingest_is_all_or_nothing():
    obs, cache = MemObservations(), FakeCache()
    uc = IngestObservations(OneStreetNetwork(), obs, cache)
    with pytest.raises(InvalidInputError):
        uc.execute([Observation(10, 500, NOW), Observation(99, 10, NOW)])
    assert obs.items == [] and cache.invalidated == []
    assert uc.execute([Observation(10, 500, NOW)]) == 1 and cache.invalidated
