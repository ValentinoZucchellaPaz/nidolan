"""Protege las rutas con sesión y token contra solicitudes cruzadas."""

import secrets
from typing import Annotated

from fastapi import Depends, HTTPException, Request


def current_user(request: Request) -> str:
    username = request.session.get("username")
    if not username:
        raise HTTPException(401, "Iniciá sesión para continuar.")
    return username


def csrf_guard(request: Request, user: Annotated[str, Depends(current_user)]) -> str:
    expected = request.session.get("csrf_token", "")
    received = request.headers.get("X-CSRF-Token", "")
    if not expected or not secrets.compare_digest(received, expected):
        raise HTTPException(403, "Solicitud no autorizada.")
    return user


User = Annotated[str, Depends(current_user)]
MutationUser = Annotated[str, Depends(csrf_guard)]
