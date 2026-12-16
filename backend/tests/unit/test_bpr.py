import math

import pytest

from app.domain.traffic.bpr import bpr_time_s, free_flow_time_s, hcm_uniform_delay_s, travel_time_index

pytestmark = pytest.mark.unit


def test_free_flow_time_100m_at_36kmh_is_10s():
    assert free_flow_time_s(100, 36) == pytest.approx(10.0)


def test_free_flow_rejects_invalid_speed():
    with pytest.raises(ValueError):
        free_flow_time_s(100, 0)


def test_bpr_without_traffic_equals_free_flow():
    assert bpr_time_s(60, 0, 800) == 60


def test_bpr_at_capacity_adds_15_percent_with_default_params():
    assert bpr_time_s(60, 800, 800) == pytest.approx(69.0)


def test_bpr_is_monotonic_in_volume():
    times = [bpr_time_s(60, v, 800) for v in range(0, 2000, 100)]
    assert times == sorted(times)


def test_bpr_zero_capacity_is_impassable():
    assert math.isinf(bpr_time_s(60, 10, 0))


def test_hcm_uniform_delay_known_value():
    # C=90, g=40, X=0.5 -> 0.5*90*(1-0.444)^2/(1-0.5*0.444)= 17.86 s
    assert hcm_uniform_delay_s(90, 40, 0.5) == pytest.approx(17.857, rel=1e-3)


def test_hcm_delay_caps_saturation_at_one():
    assert hcm_uniform_delay_s(90, 40, 3.0) == hcm_uniform_delay_s(90, 40, 1.0)


def test_hcm_invalid_green():
    with pytest.raises(ValueError):
        hcm_uniform_delay_s(90, 120, 0.5)


def test_tti():
    assert travel_time_index(15, 10) == 1.5
    assert travel_time_index(5, 0) == 1.0
