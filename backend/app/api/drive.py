"""Expone Mi Drive, favoritos y papelera mediante JSON y archivos."""

from typing import Annotated, Literal

from fastapi import APIRouter, File, Form, Request, UploadFile
from fastapi.responses import FileResponse, Response

from app.api.deps import MutationUser, User
from app.api.media import inline_file_response
from app.api.schemas import (
    DriveListing,
    Entry,
    EntryWithParents,
    FavoriteBody,
    FolderBody,
    MoveBody,
    NameBody,
    TagsBody,
    UploadResult,
)
from app.core.errors import AppError
from app.services import drive
from app.storage.files import managed_file_path

router = APIRouter(prefix="/api", tags=["drive"])


@router.get("/drive", response_model=DriveListing)
@router.get("/drive/{folder_id}", response_model=DriveListing)
def browse_drive(request: Request, user: User, folder_id: str | None = None, sort: Literal["name", "date"] = "name"):
    return drive.list_drive(request.app.state.settings, folder_id, sort)


@router.get("/recent", response_model=list[Entry])
def recent(request: Request, user: User):
    return drive.recent_entries(request.app.state.settings)


@router.post("/folders", status_code=201)
def create_folder(body: FolderBody, request: Request, user: MutationUser):
    folder_id = drive.create_folder(request.app.state.settings, body.parent_id, body.name)
    return {"id": folder_id}


@router.put("/nodes/{node_id}/name", status_code=204)
def rename(node_id: str, body: NameBody, request: Request, user: MutationUser) -> Response:
    drive.rename(request.app.state.settings, node_id, body.name)
    return Response(status_code=204)


@router.put("/nodes/{node_id}/parent", status_code=204)
def move(node_id: str, body: MoveBody, request: Request, user: MutationUser) -> Response:
    drive.move(request.app.state.settings, node_id, body.parent_id)
    return Response(status_code=204)


@router.put("/nodes/{node_id}/favorite", status_code=204)
def favorite(node_id: str, body: FavoriteBody, request: Request, user: MutationUser) -> Response:
    drive.set_favorite(request.app.state.settings, node_id, body.favorite)
    return Response(status_code=204)


@router.put("/nodes/{node_id}/tags", status_code=204)
def tags(node_id: str, body: TagsBody, request: Request, user: MutationUser) -> Response:
    drive.update_tags(request.app.state.settings, node_id, body.tags)
    return Response(status_code=204)


@router.post("/files", response_model=UploadResult)
def upload(
    request: Request,
    user: MutationUser,
    uploads: Annotated[list[UploadFile], File(alias="upload")],
    parent_id: Annotated[str, Form()] = "",
):
    settings = request.app.state.settings
    uploaded = []
    failed = []
    for item in uploads:
        try:
            file_id = drive.save_upload(settings, parent_id or None, item.filename or "", item.file)
            uploaded.append(drive.managed_entry(drive.file_item(settings, file_id)))
        except AppError as exc:
            failed.append({"name": item.filename or "", "detail": exc.detail, "status_code": exc.status_code})
            item.file.close()
    return {"uploaded": uploaded, "failed": failed}


@router.get("/files/{file_id}", response_model=EntryWithParents)
def file_metadata(file_id: str, request: Request, user: User):
    return drive.file_entry_with_parents(request.app.state.settings, file_id)


@router.get("/files/{file_id}/download")
def download(file_id: str, request: Request, user: User):
    settings = request.app.state.settings
    item = drive.file_item(settings, file_id)
    return FileResponse(managed_file_path(settings, item["storage_name"]), media_type="application/octet-stream", filename=item["name"])


@router.get("/files/{file_id}/content")
def content(file_id: str, request: Request, user: User):
    settings = request.app.state.settings
    item = drive.file_item(settings, file_id)
    return inline_file_response(managed_file_path(settings, item["storage_name"]), item["name"])


@router.get("/favorites", response_model=list[Entry])
def favorites(request: Request, user: User):
    return [drive.managed_entry(item) for item in drive.favorite_entries(request.app.state.settings)]


@router.post("/nodes/{node_id}/trash", status_code=204)
def trash_node(node_id: str, request: Request, user: MutationUser) -> Response:
    drive.trash_node(request.app.state.settings, node_id)
    return Response(status_code=204)


@router.get("/trash", response_model=list[Entry])
def trash(request: Request, user: User):
    return [drive.managed_entry(item) for item in drive.trash_entries(request.app.state.settings)]


@router.post("/trash/{node_id}/restore", status_code=204)
def restore(node_id: str, request: Request, user: MutationUser) -> Response:
    drive.restore_node(request.app.state.settings, node_id)
    return Response(status_code=204)


@router.delete("/trash/{node_id}", status_code=204)
def delete(node_id: str, request: Request, user: MutationUser) -> Response:
    drive.permanently_delete_trashed_node(request.app.state.settings, node_id)
    return Response(status_code=204)


@router.delete("/trash")
def empty(request: Request, user: MutationUser):
    return {"deleted": drive.empty_trash(request.app.state.settings)}
