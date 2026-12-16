"""Parámetros del modelo de tráfico (tesis, apartado 2.5.9 y ecuación 8)."""
from dataclasses import dataclass

HORIZONS_MIN = (15, 30, 60)


@dataclass(frozen=True)
class TrafficParameters:
    bpr_alpha: float = 0.15
    bpr_beta: float = 4.0
    alert_penalty_lambda: float = 2.0
    saturation_threshold: float = 0.85  # v/c a partir del cual una arista se considera saturada
    history_hours: int = 24 * 7

    @staticmethod
    def horizon_for(depart_in_min: int) -> int:
        """Menor horizonte de pronóstico que cubre la hora de salida."""
        return min((h for h in HORIZONS_MIN if h >= depart_in_min), default=HORIZONS_MIN[-1])
