from __future__ import annotations

import json
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, RedirectResponse

from app.auth import User, current_user
from app.db import database_connection
from app.drive_store import (
    all_folders,
    breadcrumbs,
    children,
    create_folder,
    empty_trash,
    favorite_entries,
    folder,
    move,
    node,
    permanently_delete_trashed_node,
    rename,
    restore_node,
    save_upload,
    toggle_favorite,
    trash_entries,
    trash_node,
    update_tags,
)
from app.media import inline_file_response, preview_mime_type
from app.sources import configured_sources, source_status
from app.views import describe_entry, render

router = APIRouter(tags=["drive"], dependencies=[Depends(current_user)])


def parent_id(value: str) -> str | None:
    return value or None


def location(folder_id: str | None) -> str:
    return f"/drive/{folder_id}" if folder_id else "/drive"


def managed_file_path(settings, item):
    root = settings.data_dir.resolve()
    path = (root / item["storage_name"]).resolve()
    if path.parent != root or not path.is_file():
        raise HTTPException(404, "El archivo ya no está disponible.")
    return path


def managed_entry(item):
    is_folder = item["kind"] == "folder"
    entry = describe_entry(
        item["name"],
        is_folder,
        item["size_bytes"],
        location(item["id"]) if is_folder else f"/files/{item['id']}/download",
        item["updated_at"],
        item["id"],
    )
    if not is_folder and preview_mime_type(item["name"]):
        entry["preview_url"] = f"/files/{item['id']}/preview"
        entry["content_url"] = f"/files/{item['id']}/content"
    entry["favorite"] = bool(item["is_favorite"])
    try:
        entry["tags"] = json.loads(item["tags_json"])
    except (TypeError, json.JSONDecodeError):
        entry["tags"] = []
    return entry


@router.get("/")
def home(request: Request, user: User):
    settings = request.app.state.settings
    with database_connection(settings) as db:
        recent = db.execute(
            "SELECT * FROM nodes WHERE kind = 'file' AND trashed_at IS NULL ORDER BY created_at DESC LIMIT 8"
        ).fetchall()
    sources = configured_sources(settings)
    recent_entries = [managed_entry(item) for item in recent]
    return render(request, "home.html", title="Inicio", active="home", sources=sources, recent=recent_entries,
                  source_status=source_status, describe_entry=describe_entry)


@router.get("/drive")
@router.get("/drive/{folder_id}")
def browse_drive(
    request: Request,
    user: User,
    folder_id: str = "",
    sort: str = "name",
    view: str = "list",
    uploaded: int = 0,
    failed: int = 0,
):
    settings = request.app.state.settings
    current = parent_id(folder_id)
    sort = "date" if sort == "date" else "name"
    view = "grid" if view == "grid" else "list"
    with database_connection(settings) as db:
        folder(db, current)
        trail = breadcrumbs(db, current)
        rows = children(db, current, sort)
        folders = all_folders(db)
        destinations = [{"id": item["id"], "label": " / ".join(part["name"] for part in breadcrumbs(db, item["id"]))} for item in folders]
    crumbs = [{"name": "Mi Drive", "url": "/drive"}] + [{"name": item["name"], "url": location(item["id"])} for item in trail]
    entries = [managed_entry(item) for item in rows]
    return render(request, "browser.html", title=crumbs[-1]["name"], sources=configured_sources(settings),
                  active="drive", entries=entries, crumbs=crumbs, parent_url=crumbs[-2]["url"] if len(crumbs) > 1 else "/",
                  current_url=location(current), offline=False, managed=True, sort=sort, view=view, folders=destinations,
                  folder_id=current or "", uploaded=max(0, uploaded), failed=max(0, failed))


@router.post("/folders")
def add_folder(request: Request, user: User, name: Annotated[str, Form()], parent: Annotated[str, Form()] = ""):
    create_folder(request.app.state.settings, parent_id(parent), name)
    return RedirectResponse(location(parent_id(parent)), status_code=303)


@router.post("/nodes/{node_id}/rename")
def rename_node(node_id: str, request: Request, user: User, name: Annotated[str, Form()]):
    previous = rename(request.app.state.settings, node_id, name)
    return RedirectResponse(location(previous), status_code=303)


@router.post("/nodes/{node_id}/move")
def move_node(node_id: str, request: Request, user: User, destination: Annotated[str, Form()] = ""):
    previous = move(request.app.state.settings, node_id, parent_id(destination))
    return RedirectResponse(location(previous), status_code=303)


@router.post("/files")
def upload_file(request: Request, user: User, upload: Annotated[UploadFile, File()], parent: Annotated[str, Form()] = ""):
    save_upload(request.app.state.settings, parent_id(parent), upload)
    return RedirectResponse(location(parent_id(parent)), status_code=303)


@router.post("/files/batch")
def upload_files(
    request: Request,
    user: User,
    uploads: Annotated[list[UploadFile], File(alias="upload")],
    parent: Annotated[str, Form()] = "",
    view: Annotated[str, Form()] = "list",
    sort: Annotated[str, Form()] = "name",
):
    uploaded = 0
    failed = 0
    for upload in uploads:
        try:
            save_upload(request.app.state.settings, parent_id(parent), upload)
            uploaded += 1
        except HTTPException:
            failed += 1
            upload.file.close()
    safe_view = "grid" if view == "grid" else "list"
    safe_sort = "date" if sort == "date" else "name"
    suffix = f"?uploaded={uploaded}&failed={failed}&view={safe_view}&sort={safe_sort}"
    return RedirectResponse(location(parent_id(parent)) + suffix, status_code=303)


@router.post("/nodes/{node_id}/trash")
def move_to_trash(node_id: str, request: Request, user: User):
    parent = trash_node(request.app.state.settings, node_id)
    return RedirectResponse(location(parent), status_code=303)


@router.get("/trash")
def trash_page(request: Request, user: User):
    settings = request.app.state.settings
    return render(
        request,
        "trash.html",
        title="Papelera",
        sources=configured_sources(settings),
        active="trash",
        entries=trash_entries(settings),
    )


@router.post("/trash/{node_id}/restore")
def restore_from_trash(node_id: str, request: Request, user: User):
    restore_node(request.app.state.settings, node_id)
    return RedirectResponse("/trash", status_code=303)


@router.post("/trash/{node_id}/delete")
def delete_from_trash(node_id: str, request: Request, user: User):
    permanently_delete_trashed_node(request.app.state.settings, node_id)
    return RedirectResponse("/trash", status_code=303)


@router.post("/trash/empty")
def empty_trash_page(request: Request, user: User):
    empty_trash(request.app.state.settings)
    return RedirectResponse("/trash", status_code=303)


@router.get("/favorites")
def favorites_page(request: Request, user: User):
    settings = request.app.state.settings
    entries = [managed_entry(item) for item in favorite_entries(settings)]
    return render(
        request,
        "favorites.html",
        title="Favoritos",
        sources=configured_sources(settings),
        active="favorites",
        entries=entries,
    )


@router.post("/nodes/{node_id}/favorite")
def favorite_node(node_id: str, request: Request, user: User):
    parent, _ = toggle_favorite(request.app.state.settings, node_id)
    return RedirectResponse(location(parent), status_code=303)


@router.post("/nodes/{node_id}/tags")
def tag_node(node_id: str, request: Request, user: User, tags: Annotated[str, Form()] = ""):
    parent = update_tags(request.app.state.settings, node_id, tags)
    return RedirectResponse(location(parent), status_code=303)


@router.get("/files/{file_id}/preview")
def preview_file(file_id: str, request: Request, user: User):
    settings = request.app.state.settings
    with database_connection(settings) as db:
        item = node(db, file_id)
    mime_type = preview_mime_type(item["name"])
    if item["kind"] != "file" or mime_type is None:
        raise HTTPException(415, "La vista previa solo está disponible para imágenes y PDF.")
    managed_file_path(settings, item)
    return render(
        request,
        "preview.html",
        title=item["name"],
        name=item["name"],
        mime_type=mime_type,
        content_url=f"/files/{file_id}/content",
        download_url=f"/files/{file_id}/download",
        back_url=location(item["parent_id"]),
        location_label="Mi Drive",
        sources=configured_sources(settings),
        active="drive",
    )


@router.get("/files/{file_id}/content")
def preview_file_content(file_id: str, request: Request, user: User):
    settings = request.app.state.settings
    with database_connection(settings) as db:
        item = node(db, file_id)
    if item["kind"] != "file":
        raise HTTPException(404, "Archivo no encontrado.")
    return inline_file_response(managed_file_path(settings, item), item["name"])


@router.get("/files/{file_id}/download")
def download_file(file_id: str, request: Request, user: User):
    settings = request.app.state.settings
    with database_connection(settings) as db:
        item = node(db, file_id)
    if item["kind"] != "file":
        raise HTTPException(404, "Archivo no encontrado.")
    path = managed_file_path(settings, item)
    return FileResponse(path, media_type="application/octet-stream", filename=item["name"])
