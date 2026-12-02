"""Consulta la búsqueda global por nombre."""

from typing import Annotated

from fastapi import APIRouter, Query, Request

from app.api.deps import User
from app.api.schemas import SearchResults
from app.services.search import search_all

router = APIRouter(prefix="/api", tags=["search"])


@router.get("/search", response_model=SearchResults)
def search(
    request: Request,
    user: User,
    q: str = "",
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=15)] = 15,
):
    return search_all(request.app.state.settings, q, offset, limit)
