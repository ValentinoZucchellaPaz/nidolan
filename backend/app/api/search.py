"""Consulta la búsqueda global por nombre."""

from fastapi import APIRouter, Request

from app.api.deps import User
from app.api.schemas import SearchResults
from app.services.search import search_all

router = APIRouter(prefix="/api", tags=["search"])


@router.get("/search", response_model=SearchResults)
def search(request: Request, user: User, q: str = ""):
    return search_all(request.app.state.settings, q)
