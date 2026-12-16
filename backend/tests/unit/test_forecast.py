from datetime import UTC, datetime, timedelta

import pytest

from app.domain.traffic.forecast import (
    SeasonalBlendModel,
    effective_capacity,
    exp_smooth,
    forecast_edge,
    mae,
    mape,
    rmse,
)

pytestmark = pytest.mark.unit
NOW = datetime(2027, 4, 10, 8, 0, tzinfo=UTC)


def test_exp_smooth():
    assert exp_smooth([10, 10, 10]) == 10
    assert exp_smooth([]) == 0


def test_effective_capacity():
    assert effective_capacity(1000, 0) == 1000
    assert effective_capacity(1000, 0.5) == pytest.approx(550)
    assert effective_capacity(1000, 1) == 0


def test_model_uses_recent_level_for_short_horizon():
    hist = [(NOW - timedelta(hours=k), 500.0) for k in range(6, 0, -1)]
    assert SeasonalBlendModel().predict(hist, NOW + timedelta(minutes=15)) == pytest.approx(500)


def test_forecast_returns_three_horizons_and_closure_is_impassable():
    hist = [(NOW - timedelta(hours=k), 600.0) for k in range(6, 0, -1)]
    fc = forecast_edge(hist, NOW, 110, 25, 700)
    assert [f.horizon_min for f in fc] == [15, 30, 60]
    assert all(f.travel_time_s >= f.free_flow_s for f in fc)
    closed = forecast_edge(hist, NOW, 110, 25, 700, severity=1.0)
    assert all(f.travel_time_s == float("inf") for f in closed)


def test_alert_increases_forecast_time():
    hist = [(NOW - timedelta(hours=k), 600.0) for k in range(6, 0, -1)]
    base = forecast_edge(hist, NOW, 110, 25, 700)[0].travel_time_s
    alert = forecast_edge(hist, NOW, 110, 25, 700, severity=0.5)[0].travel_time_s
    assert alert > base


def test_error_metrics():
    y, yh = [100, 200, 300], [110, 190, 300]
    assert mae(y, yh) == pytest.approx(6.667, rel=1e-3)
    assert rmse(y, yh) == pytest.approx(8.165, rel=1e-3)
    assert mape(y, yh) == pytest.approx(5.0)
