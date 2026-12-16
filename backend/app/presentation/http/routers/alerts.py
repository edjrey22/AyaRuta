from fastapi import APIRouter, Depends, Query

from app.application.use_cases.alerts import ChangeAlertStatus, ListAlerts, ReportAlert, ReportAlertCommand
from app.domain.entities import AlertStatus, Role, User
from app.presentation.http import deps
from app.presentation.http.schemas import AlertIn, AlertOut, AlertStatusIn

router = APIRouter(prefix="/alerts", tags=["alertas (IA semántica)"])


@router.post("", response_model=AlertOut, status_code=201, summary="Reportar aviso en texto libre")
def create_alert(body: AlertIn, user: User = Depends(deps.current_user),
                 uc: ReportAlert = Depends(deps.report_alert)):
    return uc.execute(ReportAlertCommand(text=body.text, user_id=user.id, lat=body.lat, lon=body.lon))


@router.get("", response_model=list[AlertOut], summary="Listar avisos")
def list_alerts(status: AlertStatus | None = Query(None), limit: int = Query(50, ge=1, le=200),
                uc: ListAlerts = Depends(deps.list_alerts)):
    return uc.execute(status, limit)


@router.patch("/{alert_id}", response_model=AlertOut, summary="Validar o cerrar un aviso (operador)",
              dependencies=[Depends(deps.require_role(Role.OPERATOR, Role.ADMIN))])
def update_status(alert_id: int, body: AlertStatusIn, uc: ChangeAlertStatus = Depends(deps.change_alert_status)):
    return uc.execute(alert_id, AlertStatus(body.status))
