from __future__ import annotations

from pathlib import Path

from fastapi import HTTPException
from fastapi.responses import FileResponse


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


def inline_file_response(path: Path, display_name: str | None = None) -> FileResponse:
    name = display_name or path.name
    mime_type = preview_mime_type(name)
    if mime_type is None:
        raise HTTPException(415, "La vista previa solo está disponible para imágenes y PDF.")
    return FileResponse(
        path,
        media_type=mime_type,
        filename=name,
        content_disposition_type="inline",
        headers={"X-Content-Type-Options": "nosniff"},
    )
