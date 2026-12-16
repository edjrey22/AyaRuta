from datetime import UTC, datetime

from fastapi import APIRouter, Depends

from app.application.use_cases.ingestion import IngestObservations
from app.domain.entities import Observation, Role
from app.presentation.http import deps
from app.presentation.http.schemas import ObservationBatchIn

router = APIRouter(tags=["ingesta (M1/M2)"])


@router.post("/observations", status_code=202,
             summary="Ingesta por lotes de conteos del módulo de visión o de SUMO",
             dependencies=[Depends(deps.require_role(Role.OPERATOR, Role.ADMIN))])
def ingest(body: ObservationBatchIn, uc: IngestObservations = Depends(deps.ingest_observations)):
    now = datetime.now(UTC)
    items = [Observation(edge_id=o.edge_id, volume_vph=o.volume_vph, speed_kmh=o.speed_kmh,
                         observed_at=o.observed_at or now, source=o.source) for o in body.items]
    return {"accepted": uc.execute(items)}
