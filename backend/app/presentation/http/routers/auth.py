from fastapi import APIRouter, Depends

from app.application.use_cases.auth import Authenticate, RegisterCommand, RegisterDriver
from app.domain.entities import User
from app.presentation.http import deps
from app.presentation.http.schemas import LoginIn, RegisterIn, TokenOut, UserOut

router = APIRouter(prefix="/auth", tags=["autenticación"])


@router.post("/register", response_model=UserOut, status_code=201, summary="Registrar conductor")
def register(body: RegisterIn, uc: RegisterDriver = Depends(deps.register_driver)):
    return uc.execute(RegisterCommand(body.email, body.full_name, body.password))


@router.post("/login", response_model=TokenOut, summary="Iniciar sesión (JWT)")
def login(body: LoginIn, uc: Authenticate = Depends(deps.authenticate)):
    return TokenOut(access_token=uc.execute(body.email, body.password))


@router.get("/me", response_model=UserOut, summary="Perfil del conductor autenticado")
def me(user: User = Depends(deps.current_user)):
    return user
