"""Reglas de carpetas, metadatos, favoritos y papelera de Mi Drive."""

from __future__ import annotations

import json
import os
import sqlite3
import uuid
from datetime import UTC, datetime
from pathlib import Path

from app.core.config import Settings
from app.core.errors import AppError
from app.storage.database import database_connection, now
from app.storage.files import delete_blob, write_upload


def managed_entry(item) -> dict:
    return {
        "id": item["id"],
        "parent_id": item["parent_id"],
        "source_id": None,
        "path": None,
        "name": item["name"],
        "kind": item["kind"],
        "size_bytes": item["size_bytes"],
        "updated_at": item["updated_at"],
        "favorite": bool(item["is_favorite"]),
        "tags": json.loads(item["tags_json"]),
        "location": "Mi Drive",
    }


def valid_name(name: str) -> str:
    value = name.strip()
    if not value or value in {".", ".."} or "/" in value or "\\" in value or "\x00" in value or len(value) > 255:
        raise AppError(400, "Nombre inválido.")
    return value


def folder(db: sqlite3.Connection, folder_id: str | None):
    if not folder_id:
        return None
    row = db.execute(
        "SELECT * FROM nodes WHERE id = ? AND kind = 'folder' AND trashed_at IS NULL",
        (folder_id,),
    ).fetchone()
    if row is None:
        raise AppError(404, "Carpeta no encontrada.")
    return row


def node(db: sqlite3.Connection, node_id: str):
    row = db.execute("SELECT * FROM nodes WHERE id = ? AND trashed_at IS NULL", (node_id,)).fetchone()
    if row is None:
        raise AppError(404, "Elemento no encontrado.")
    return row


def conflict(db: sqlite3.Connection, parent_id: str | None, name: str, exclude: str | None = None) -> None:
    row = db.execute(
        "SELECT id FROM nodes WHERE parent_id IS ? AND name = ? COLLATE NOCASE AND id != ? AND trashed_at IS NULL",
        (parent_id, name, exclude or ""),
    ).fetchone()
    if row:
        raise AppError(409, "Ya existe un elemento con ese nombre en la carpeta.")


def children(db: sqlite3.Connection, parent_id: str | None, sort: str):
    order = "updated_at DESC, name COLLATE NOCASE" if sort == "date" else "kind DESC, name COLLATE NOCASE"
    return db.execute(
        f"SELECT * FROM nodes WHERE parent_id IS ? AND trashed_at IS NULL ORDER BY {order}",
        (parent_id,),
    ).fetchall()


def breadcrumbs(db: sqlite3.Connection, folder_id: str | None):
    result = []
    seen = set()
    while folder_id:
        if folder_id in seen:
            raise AppError(500, "Jerarquía de carpetas inválida.")
        seen.add(folder_id)
        item = folder(db, folder_id)
        result.append(item)
        folder_id = item["parent_id"]
    return list(reversed(result))


def all_folders(db: sqlite3.Connection):
    return db.execute(
        "SELECT id, parent_id, name FROM nodes WHERE kind = 'folder' AND trashed_at IS NULL ORDER BY name COLLATE NOCASE"
    ).fetchall()


def list_drive(settings: Settings, parent_id: str | None, sort: str) -> dict:
    with database_connection(settings) as db:
        folder(db, parent_id)
        trail = breadcrumbs(db, parent_id)
        entries = [managed_entry(item) for item in children(db, parent_id, sort)]
        destinations = [
            {"id": item["id"], "label": " / ".join(part["name"] for part in breadcrumbs(db, item["id"]))}
            for item in all_folders(db)
        ]
    return {
        "folder": {"id": parent_id, "name": trail[-1]["name"] if trail else "Mi Drive"},
        "breadcrumbs": [{"id": None, "name": "Mi Drive"}] + [{"id": item["id"], "name": item["name"]} for item in trail],
        "entries": entries,
        "destinations": destinations,
    }


def recent_entries(settings: Settings) -> list[dict]:
    with database_connection(settings) as db:
        rows = db.execute(
            "SELECT * FROM nodes WHERE kind = 'file' AND trashed_at IS NULL ORDER BY created_at DESC LIMIT 8"
        ).fetchall()
    return [managed_entry(item) for item in rows]


def file_item(settings: Settings, file_id: str) -> dict:
    with database_connection(settings) as db:
        item = node(db, file_id)
        if item["kind"] != "file":
            raise AppError(404, "Archivo no encontrado.")
        return dict(item)


def file_entry_with_parents(settings: Settings, file_id: str) -> dict:
    with database_connection(settings) as db:
        item = node(db, file_id)
        if item["kind"] != "file":
            raise AppError(404, "Archivo no encontrado.")
        entry = managed_entry(item)
        entry["parents"] = [
            {"name": parent["name"], "id": parent["id"], "path": None}
            for parent in breadcrumbs(db, item["parent_id"])
        ]
        return entry


def trash_entries(settings: Settings):
    with database_connection(settings) as db:
        return db.execute("""
            SELECT n.*
            FROM nodes AS n
            LEFT JOIN nodes AS parent ON parent.id = n.parent_id
            WHERE n.trashed_at IS NOT NULL
              AND (n.parent_id IS NULL OR parent.trashed_at IS NULL)
            ORDER BY n.trashed_at DESC, n.name COLLATE NOCASE
        """).fetchall()


def favorite_entries(settings: Settings):
    with database_connection(settings) as db:
        return db.execute(
            "SELECT * FROM nodes WHERE is_favorite = 1 AND trashed_at IS NULL "
            "ORDER BY kind DESC, name COLLATE NOCASE"
        ).fetchall()


def set_favorite(settings: Settings, node_id: str, favorite: bool) -> None:
    with database_connection(settings) as db:
        db.execute("BEGIN IMMEDIATE")
        node(db, node_id)
        db.execute("UPDATE nodes SET is_favorite = ? WHERE id = ?", (int(favorite), node_id))


def update_tags(settings: Settings, node_id: str, values: list[str]) -> str | None:
    tags: list[str] = []
    seen: set[str] = set()
    for raw in values:
        tag = raw.strip()
        if not tag:
            continue
        if len(tag) > 32 or any(ord(char) < 32 for char in tag):
            raise AppError(400, "Cada etiqueta debe tener hasta 32 caracteres.")
        key = tag.casefold()
        if key not in seen:
            seen.add(key)
            tags.append(tag)
    if len(tags) > 10:
        raise AppError(400, "Podés guardar hasta 10 etiquetas por elemento.")
    with database_connection(settings) as db:
        db.execute("BEGIN IMMEDIATE")
        item = node(db, node_id)
        db.execute("UPDATE nodes SET tags_json = ? WHERE id = ?", (json.dumps(tags, ensure_ascii=False), node_id))
        return item["parent_id"]


def trash_node(settings: Settings, node_id: str) -> str | None:
    marker = datetime.now(UTC).isoformat(timespec="microseconds")
    with database_connection(settings) as db:
        db.execute("BEGIN IMMEDIATE")
        item = node(db, node_id)
        db.execute("""
            WITH RECURSIVE subtree(id) AS (
                SELECT id FROM nodes WHERE id = ? AND trashed_at IS NULL
                UNION ALL
                SELECT child.id FROM nodes AS child
                JOIN subtree AS parent ON child.parent_id = parent.id
                WHERE child.trashed_at IS NULL
            )
            UPDATE nodes SET trashed_at = ?
            WHERE id IN (SELECT id FROM subtree)
        """, (node_id, marker))
        return item["parent_id"]


def restore_node(settings: Settings, node_id: str) -> None:
    with database_connection(settings) as db:
        db.execute("BEGIN IMMEDIATE")
        item = db.execute("SELECT * FROM nodes WHERE id = ? AND trashed_at IS NOT NULL", (node_id,)).fetchone()
        if item is None:
            raise AppError(404, "Elemento no encontrado en la papelera.")
        if item["parent_id"] is not None:
            parent = db.execute("SELECT trashed_at FROM nodes WHERE id = ?", (item["parent_id"],)).fetchone()
            if parent is None or parent["trashed_at"] is not None:
                raise AppError(409, "Restaurá primero la carpeta que contiene este elemento.")
        conflict(db, item["parent_id"], item["name"], node_id)
        marker = item["trashed_at"]
        db.execute("""
            WITH RECURSIVE subtree(id) AS (
                SELECT id FROM nodes WHERE id = ? AND trashed_at = ?
                UNION ALL
                SELECT child.id FROM nodes AS child
                JOIN subtree AS parent ON child.parent_id = parent.id
                WHERE child.trashed_at = ?
            )
            UPDATE nodes SET trashed_at = NULL
            WHERE id IN (SELECT id FROM subtree)
        """, (node_id, marker, marker))


def permanently_delete_trashed_node(settings: Settings, node_id: str) -> int:
    with database_connection(settings) as db:
        db.execute("BEGIN IMMEDIATE")
        item = db.execute("SELECT id FROM nodes WHERE id = ? AND trashed_at IS NOT NULL", (node_id,)).fetchone()
        if item is None:
            raise AppError(404, "Elemento no encontrado en la papelera.")
        descendants = db.execute("""
            WITH RECURSIVE subtree(id, depth) AS (
                SELECT id, 0 FROM nodes WHERE id = ?
                UNION ALL
                SELECT child.id, parent.depth + 1
                FROM nodes AS child JOIN subtree AS parent ON child.parent_id = parent.id
            )
            SELECT n.id, n.storage_name, subtree.depth
            FROM subtree JOIN nodes AS n ON n.id = subtree.id
            ORDER BY subtree.depth DESC
        """, (node_id,)).fetchall()
        storage_names = [row["storage_name"] for row in descendants if row["storage_name"]]
        for row in descendants:
            db.execute("DELETE FROM nodes WHERE id = ?", (row["id"],))
    for storage_name in storage_names:
        delete_blob(settings, storage_name)
    return len(descendants)


def empty_trash(settings: Settings) -> int:
    with database_connection(settings) as db:
        roots = db.execute("""
            SELECT n.id
            FROM nodes AS n
            LEFT JOIN nodes AS parent ON parent.id = n.parent_id
            WHERE n.trashed_at IS NOT NULL
              AND (n.parent_id IS NULL OR parent.trashed_at IS NULL)
            ORDER BY n.id
        """).fetchall()
    deleted = 0
    for item in roots:
        deleted += permanently_delete_trashed_node(settings, item["id"])
    return deleted


def create_folder(settings: Settings, parent_id: str | None, name: str):
    name = valid_name(name)
    folder_id = uuid.uuid4().hex
    with database_connection(settings) as db:
        db.execute("BEGIN IMMEDIATE")
        folder(db, parent_id)
        conflict(db, parent_id, name)
        db.execute(
            "INSERT INTO nodes (id,parent_id,name,kind,created_at,updated_at) VALUES (?,?,?,'folder',?,?)",
            (folder_id, parent_id, name, now(), now()),
        )
    return folder_id


def rename(settings: Settings, node_id: str, name: str):
    name = valid_name(name)
    with database_connection(settings) as db:
        db.execute("BEGIN IMMEDIATE")
        item = node(db, node_id)
        conflict(db, item["parent_id"], name, node_id)
        db.execute("UPDATE nodes SET name = ?, updated_at = ? WHERE id = ?", (name, now(), node_id))
        return item["parent_id"]


def move(settings: Settings, node_id: str, destination: str | None):
    with database_connection(settings) as db:
        db.execute("BEGIN IMMEDIATE")
        item = node(db, node_id)
        folder(db, destination)
        if destination == node_id:
            raise AppError(400, "No se puede mover una carpeta dentro de sí misma.")
        ancestor = destination
        while ancestor:
            if ancestor == node_id:
                raise AppError(400, "No se puede mover una carpeta dentro de una subcarpeta suya.")
            ancestor = folder(db, ancestor)["parent_id"]
        conflict(db, destination, item["name"], node_id)
        db.execute("UPDATE nodes SET parent_id = ?, updated_at = ? WHERE id = ?", (destination, now(), node_id))
        return item["parent_id"]


def save_upload(settings: Settings, parent_id: str | None, filename: str, stream):
    name = valid_name(Path(filename).name)
    file_id = uuid.uuid4().hex
    storage_name = f"{file_id}.bin"
    temporary = settings.data_dir / f".{file_id}.uploading"
    final = settings.data_dir / storage_name
    try:
        temporary, final, size = write_upload(settings, file_id, stream)
        with database_connection(settings) as db:
            db.execute("BEGIN IMMEDIATE")
            folder(db, parent_id)
            conflict(db, parent_id, name)
            os.replace(temporary, final)
            db.execute(
                "INSERT INTO nodes (id,parent_id,name,kind,storage_name,size_bytes,created_at,updated_at) VALUES (?,?,?,'file',?,?,?,?)",
                (file_id, parent_id, name, storage_name, size, now(), now()),
            )
    except OSError as exc:
        raise AppError(507 if exc.errno == 28 else 500, "No se pudo guardar el archivo. Revisá el espacio y los permisos del disco.") from exc
    finally:
        stream.close()
        temporary.unlink(missing_ok=True)
        with database_connection(settings) as db:
            exists = db.execute("SELECT id FROM nodes WHERE id = ?", (file_id,)).fetchone()
        if not exists:
            final.unlink(missing_ok=True)
    return file_id
