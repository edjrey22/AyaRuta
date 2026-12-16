"""Función de costo BPR y demora semafórica uniforme (HCM). Tesis, ecuaciones (5) y (6)."""
from __future__ import annotations


def free_flow_time_s(length_m: float, free_speed_kmh: float) -> float:
    """t0(e): tiempo a flujo libre en segundos."""
    if length_m < 0 or free_speed_kmh <= 0:
        raise ValueError("longitud debe ser >= 0 y velocidad > 0")
    return length_m / (free_speed_kmh / 3.6)


def bpr_time_s(t0: float, volume: float, capacity: float, alpha: float = 0.15, beta: float = 4.0) -> float:
    """t(e) = t0(e) * [1 + alpha * (v/c)^beta]."""
    if capacity <= 0:
        return float("inf")
    vc = max(volume, 0.0) / capacity
    return t0 * (1.0 + alpha * vc**beta)


def hcm_uniform_delay_s(cycle_s: float, green_s: float, x: float) -> float:
    """d1 = 0.5 C (1 - g/C)^2 / (1 - min(1, X) g/C)."""
    if cycle_s <= 0 or not (0 < green_s <= cycle_s):
        raise ValueError("ciclo y verde inválidos")
    g_c = green_s / cycle_s
    denom = 1.0 - min(1.0, max(x, 0.0)) * g_c
    if denom <= 0:  # verde = ciclo y X>=1: sin demora uniforme por rojo
        return 0.0
    return 0.5 * cycle_s * (1.0 - g_c) ** 2 / denom


def travel_time_index(tt: float, tt0: float) -> float:
    """TTI = TT / TT0 (ecuación 1)."""
    return tt / tt0 if tt0 > 0 else 1.0
