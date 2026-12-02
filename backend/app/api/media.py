"""Entrega imágenes y PDF en línea sin permitir otros tipos de vista previa."""

from pathlib import Path

from fastapi.responses import FileResponse

from app.core.errors import AppError

PREVIEW_MIME_TYPES = {
    ".gif": "image/gif",
    ".jpeg": "image/jpeg",
    ".jpg": "image/jpeg",
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".webp": "image/webp",
}


def preview_mime_type(name: str) -> str | None:
    return PREVIEW_MIME_TYPES.get(Path(name).suffix.lower())


def inline_file_response(path: Path, name: str) -> FileResponse:
    mime_type = preview_mime_type(name)
    if mime_type is None:
        raise AppError(415, "La vista previa solo está disponible para imágenes y PDF.")
    return FileResponse(path, media_type=mime_type, filename=name, content_disposition_type="inline", headers={"X-Content-Type-Options": "nosniff"})
