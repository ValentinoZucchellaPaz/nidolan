"""Lista y entrega archivos de ubicaciones vinculadas de solo lectura."""

from typing import Literal

from fastapi import APIRouter, Request
from fastapi.responses import FileResponse

from app.api.deps import User
from app.api.media import inline_file_response
from app.api.schemas import EntryWithParents, SourceInfo, SourceListing
from app.core.errors import AppError
from app.services.sources import (
    configured_sources,
    list_source,
    resolved_source_path,
    source_by_id,
    source_entry,
    source_parents,
    source_status,
)

router = APIRouter(prefix="/api/sources", tags=["sources"])


@router.get("", response_model=list[SourceInfo])
def sources(request: Request, user: User):
    return [
        {"id": item["id"], "name": item["name"], "available": source_status(item)}
        for item in configured_sources(request.app.state.settings)
    ]


@router.get("/{source_id}/entries", response_model=SourceListing)
def entries(source_id: str, request: Request, user: User, path: str = "", sort: Literal["name", "date"] = "name"):
    source = source_by_id(request.app.state.settings, source_id)
    return list_source(source, path, sort)


@router.get("/{source_id}/file", response_model=EntryWithParents)
def file_info(source_id: str, request: Request, user: User, path: str):
    source = source_by_id(request.app.state.settings, source_id)
    target = resolved_source_path(source, path)
    if not target.is_file():
        raise AppError(404, "Archivo no encontrado.")
    entry = source_entry(source, target)
    entry["parents"] = source_parents(entry["path"])
    return entry


@router.get("/{source_id}/download")
def download(source_id: str, request: Request, user: User, path: str):
    source = source_by_id(request.app.state.settings, source_id)
    target = resolved_source_path(source, path)
    if not target.is_file():
        raise AppError(404, "Archivo no encontrado.")
    return FileResponse(target, media_type="application/octet-stream", filename=target.name)


@router.get("/{source_id}/content")
def content(source_id: str, request: Request, user: User, path: str):
    source = source_by_id(request.app.state.settings, source_id)
    target = resolved_source_path(source, path)
    if not target.is_file():
        raise AppError(404, "Archivo no encontrado.")
    return inline_file_response(target, target.name)
