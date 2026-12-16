"""Casos de uso de ingesta de conteos e indicadores de eficiencia (spec 005, RF-10/RF-11)."""
from __future__ import annotations

from collections.abc import Sequence

from app.application.edge_states import TRAFFIC_NAMESPACES
from app.application.ports import Cache, ObservationRepository, RoadNetworkRepository, TripLogRepository
from app.domain.entities import Observation, RouteMode, TripStats
from app.domain.errors import InvalidInputError


class IngestObservations:
    def __init__(self, network: RoadNetworkRepository, observations: ObservationRepository, cache: Cache):
        self.network, self.observations, self.cache = network, observations, cache

    def execute(self, items: Sequence[Observation]) -> int:
        known = self.network.edge_ids()
        bad = sorted({o.edge_id for o in items if o.edge_id not in known})
        if bad:  # todo o nada
            raise InvalidInputError(f"Aristas inexistentes: {bad[:10]}")
        n = self.observations.add_many(items)
        for ns in TRAFFIC_NAMESPACES:
            self.cache.invalidate(ns)
        return n


class GetTripStats:
    def __init__(self, trips: TripLogRepository):
        self.trips = trips

    def execute(self, mode: RouteMode) -> TripStats:
        return self.trips.stats(mode)
