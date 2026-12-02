"""Lee ubicaciones vinculadas y bloquea rutas que salgan de su raíz."""

import json
import os
import re
from datetime import UTC, datetime
from pathlib import Path

from app.core.config import Settings
from app.core.errors import AppError


def configured_sources(settings: Settings) -> list[dict]:
    if settings.sources_file is None:
        return [{"id": "facultad", "name": "Facultad", "path": str(settings.library_dir)}]
    try:
        data = json.loads(settings.sources_file.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            raise ValueError("La configuración debe ser una lista.")
        seen = set()
        for source in data:
            if not isinstance(source, dict) or not isinstance(source.get("id"), str) or not re.fullmatch(r"[a-z0-9-]+", source["id"]):
                raise ValueError("Identificador de ubicación inválido.")
            if source["id"] in seen or not isinstance(source.get("name"), str) or not source["name"].strip():
                raise ValueError("Nombre o identificador de ubicación inválido.")
            if not isinstance(source.get("path"), str) or not Path(source["path"]).is_absolute():
                raise ValueError("Cada ubicación necesita una ruta absoluta dentro del contenedor.")
            seen.add(source["id"])
        return data
    except (OSError, json.JSONDecodeError, ValueError, KeyError) as exc:
        raise RuntimeError(f"Configuración de ubicaciones inválida: {exc}") from exc


def source_by_id(settings: Settings, source_id: str) -> dict:
    for source in configured_sources(settings):
        if source["id"] == source_id:
            return source
    raise AppError(404, "Ubicación no encontrada.")


def source_status(source: dict) -> bool:
    try:
        return Path(source["path"]).is_dir()
    except OSError:
        return False


def resolved_source_path(source: dict, relative: str) -> Path:
    root = Path(source["path"]).resolve()
    if not root.is_dir():
        raise AppError(503, "Esta ubicación no está disponible. Revisá su montaje en Docker.")
    try:
        target = (root / relative).resolve(strict=True)
        target.relative_to(root)
    except (OSError, ValueError, RuntimeError):
        raise AppError(404, "Elemento no encontrado en esta ubicación.") from None
    return target


def source_entry(source: dict, path: Path) -> dict:
    root = Path(source["path"]).resolve()
    resolved = path.resolve(strict=True)
    resolved.relative_to(root)
    info = resolved.stat()
    return {
        "id": None,
        "parent_id": None,
        "source_id": source["id"],
        "path": path.relative_to(root).as_posix(),
        "name": path.name,
        "kind": "folder" if resolved.is_dir() else "file",
        "size_bytes": 0 if resolved.is_dir() else info.st_size,
        "updated_at": datetime.fromtimestamp(info.st_mtime, UTC).isoformat(timespec="seconds"),
        "favorite": False,
        "tags": [],
        "location": source["name"],
    }


def list_source(source: dict, relative: str, sort: str) -> dict:
    if not source_status(source):
        if relative:
            raise AppError(503, "Esta ubicación no está disponible.")
        return {"source": {"id": source["id"], "name": source["name"], "available": False}, "entries": [], "breadcrumbs": [], "offline": True}
    current = resolved_source_path(source, relative)
    if not current.is_dir():
        raise AppError(404, "Abrí la carpeta o descargá el archivo.")
    try:
        entries = []
        for item in current.iterdir():
            try:
                entries.append(source_entry(source, item))
            except (OSError, ValueError, RuntimeError):
                continue
        if sort == "date":
            entries.sort(key=lambda item: item["updated_at"], reverse=True)
        else:
            entries.sort(key=lambda item: (item["kind"] != "folder", item["name"].casefold()))
    except OSError as exc:
        raise AppError(503, "No se pudo leer esta carpeta.") from exc
    parts = Path(relative).parts if relative else ()
    breadcrumbs = [{"name": source["name"], "path": ""}]
    for index, part in enumerate(parts):
        breadcrumbs.append({"name": part, "path": "/".join(parts[:index + 1])})
    return {"source": {"id": source["id"], "name": source["name"], "available": True}, "entries": entries, "breadcrumbs": breadcrumbs, "offline": False}


def search_source(source: dict, query: str, remaining: int, limit: int = 20_000) -> tuple[list[dict], bool]:
    root = Path(source["path"]).resolve()
    if not root.is_dir() or remaining <= 0:
        return [], False
    results = []
    visited = 0
    folded = query.casefold()
    try:
        for current, directories, files in os.walk(root, followlinks=False):
            current_path = Path(current)
            directories[:] = [name for name in directories if not (current_path / name).is_symlink()]
            for name in directories + files:
                candidate = current_path / name
                visited += 1
                if visited > limit:
                    return results, True
                if candidate.is_symlink() or folded not in name.casefold():
                    continue
                try:
                    results.append(source_entry(source, candidate))
                except (OSError, ValueError, RuntimeError):
                    continue
                if len(results) >= remaining:
                    return results, True
    except OSError:
        return results, True
    return results, False
