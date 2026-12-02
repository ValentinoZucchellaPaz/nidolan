"""Inicia, consulta y cierra la sesión del único usuario."""

import secrets

from fastapi import APIRouter, HTTPException, Request, Response

from app.api.deps import MutationUser, User
from app.api.schemas import LoginBody, SessionInfo

router = APIRouter(prefix="/api/session", tags=["session"])


@router.post("")
def login(body: LoginBody, request: Request) -> SessionInfo:
    settings = request.app.state.settings
    if not secrets.compare_digest(body.username.encode(), settings.username.encode()) or not secrets.compare_digest(body.password.encode(), settings.password.encode()):
        raise HTTPException(401, "Usuario o contraseña incorrectos.")
    request.session.clear()
    request.session["username"] = settings.username
    request.session["csrf_token"] = secrets.token_urlsafe(32)
    return SessionInfo(username=settings.username, csrf_token=request.session["csrf_token"])


@router.get("")
def session(request: Request, user: User) -> SessionInfo:
    return SessionInfo(username=user, csrf_token=request.session["csrf_token"])


@router.delete("", status_code=204)
def logout(request: Request, user: MutationUser) -> Response:
    request.session.clear()
    return Response(status_code=204)
