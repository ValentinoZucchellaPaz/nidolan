"""Escribe, lee y elimina solo blobs gestionados dentro de DATA_DIR."""

from pathlib import Path
from typing import BinaryIO

from app.core.config import Settings
from app.core.errors import AppError


def managed_file_path(settings: Settings, storage_name: str) -> Path:
    root = settings.data_dir.resolve()
    path = (root / storage_name).resolve()
    if path.parent != root or not path.is_file():
        raise AppError(404, "El archivo ya no está disponible.")
    return path


def write_upload(settings: Settings, file_id: str, stream: BinaryIO) -> tuple[Path, Path, int]:
    temporary = settings.data_dir / f".{file_id}.uploading"
    final = settings.data_dir / f"{file_id}.bin"
    size = 0
    with temporary.open("xb") as destination:
        while chunk := stream.read(1024 * 1024):
            destination.write(chunk)
            size += len(chunk)
    return temporary, final, size


def delete_blob(settings: Settings, storage_name: str) -> None:
    root = settings.data_dir.resolve()
    path = (root / storage_name).resolve()
    if path.parent == root:
        path.unlink(missing_ok=True)
