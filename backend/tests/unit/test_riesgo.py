"""Spec 009: riesgo vial con siniestros del ONSV."""
import pytest

from app.domain.traffic.risk import Crash, crashes_near_path, risk_cells

pytestmark = pytest.mark.unit


def _c(code, lat, lon, deaths=1, injured=0):
    return Crash(code, "2024-05-01 18:30:00", "Choque", deaths, injured, lat, lon, "Ayacucho")


def test_risk_cells_aggregate_by_h3():
    cells = risk_cells([_c("a", -13.16, -74.22), _c("b", -13.1601, -74.2201, 2, 3), _c("c", -13.20, -74.30)])
    assert cells[0]["crashes"] == 2 and cells[0]["deaths"] == 3 and cells[0]["injured"] == 3
    assert len(cells) == 2 and len(cells[0]["boundary"]) >= 6


def test_crashes_near_path_radius():
    path = [(-13.16, -74.22), (-13.161, -74.22)]
    near = crashes_near_path(path, [_c("cerca", -13.1605, -74.2205), _c("lejos", -13.17, -74.22)])
    assert [c.code for c in near] == ["cerca"]
    assert crashes_near_path([], [_c("x", 0, 0)]) == []
