"""Spec 007: modelo de pronóstico entrenado con LargeST y capacidad ajustada por lluvia."""
import json
from datetime import UTC, datetime, timedelta

import httpx
import pytest

from app.domain.traffic.forecast import RidgeHorizonModel, forecast_edge, weather_capacity_factor
from app.infrastructure.forecasting import MODELS, ClimatologyWeather, OpenMeteoWeather, load_volume_model

pytestmark = pytest.mark.unit
NOW = datetime(2026, 12, 16, 13, 0, tzinfo=UTC)  # 08:00 hora de Ayacucho


def _hist(values, step_min=15):
    return [(NOW - timedelta(minutes=step_min * (len(values) - 1 - i)), v) for i, v in enumerate(values)]


def test_trained_model_has_three_horizons_and_beats_persistence():
    m = load_volume_model("ridge")
    assert isinstance(m, RidgeHorizonModel) and sorted(m.coefficients) == [15, 30, 60]
    assert len(m.weekly_profile) == 168
    res = json.loads((MODELS.parents[2].parent / "docs" / "resultados" / "pronostico_largest.json")
                     .read_text(encoding="utf-8"))
    for h in ("15", "30", "60"):
        r = res["horizontes"][h]
        assert r["modelo"]["mae"] < r["persistencia"]["mae"]


def test_ridge_stable_series_predicts_close_to_level():
    m = load_volume_model("ridge")
    pred = m.predict(_hist([800, 800, 800, 800, 800, 800]), NOW + timedelta(minutes=15))
    assert 600 < pred < 1000


def test_ridge_follows_recent_rise():
    m = load_volume_model("ridge")
    flat = m.predict(_hist([500, 500, 500, 500, 500, 500]), NOW + timedelta(minutes=15))
    rising = m.predict(_hist([300, 300, 400, 500, 600, 700]), NOW + timedelta(minutes=15))
    assert rising > flat * 1.05


def test_ridge_empty_history_is_zero():
    m = RidgeHorizonModel({15: [0] * 7}, [1.0] * 168)
    assert m.predict([], NOW) == 0.0


@pytest.mark.parametrize("mm,factor", [(0, 1.0), (0.05, 1.0), (1.0, 0.92), (5.0, 0.86)])
def test_weather_capacity_factor(mm, factor):
    assert weather_capacity_factor(mm) == factor


def test_rain_increases_travel_time():
    hist = _hist([900] * 6)
    dry = forecast_edge(hist, NOW, 300, 30, 1000, horizons=(15,))[0]
    wet = forecast_edge(hist, NOW, 300, 30, 1000, horizons=(15,), capacity_factor=0.86)[0]
    assert wet.capacity_eff_vph == pytest.approx(860) and wet.travel_time_s > dry.travel_time_s


def test_climatology_uses_local_month_and_hour():
    c = ClimatologyWeather({"12-08": {"factor_capacidad": 0.95}})
    assert c.capacity_factor(NOW) == 0.95  # 13:00 UTC = 08:00 en Ayacucho
    assert c.capacity_factor(NOW + timedelta(hours=1)) == 1.0
    assert 0.9 < ClimatologyWeather.from_file().capacity_factor(NOW) <= 1.0


def test_open_meteo_live_and_fallback():
    def ok(req):
        return httpx.Response(200, json={"hourly": {"time": ["2026-12-16T13:00"], "precipitation": [3.2]}})

    live = OpenMeteoWeather(ClimatologyWeather({}), client=httpx.Client(transport=httpx.MockTransport(ok)))
    assert live.capacity_factor(NOW) == 0.86

    def down(req):
        return httpx.Response(503)

    dead = OpenMeteoWeather(ClimatologyWeather({"12-08": {"factor_capacidad": 0.97}}),
                            client=httpx.Client(transport=httpx.MockTransport(down)))
    assert dead.capacity_factor(NOW) == 0.97
