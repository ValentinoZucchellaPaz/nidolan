"""Conexiones y esquema nuevo de SQLite, sin migraciones de v1."""

import sqlite3
from contextlib import contextmanager
from datetime import UTC, datetime

from app.core.config import Settings


def now() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


@contextmanager
def database_connection(settings: Settings):
    db = sqlite3.connect(settings.state_dir / "selfdrive.sqlite3", timeout=30)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    try:
        with db:
            yield db
    finally:
        db.close()


def setup_storage(settings: Settings) -> None:
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    settings.state_dir.mkdir(parents=True, exist_ok=True)
    with database_connection(settings) as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS nodes (
                id TEXT PRIMARY KEY,
                parent_id TEXT REFERENCES nodes(id),
                name TEXT NOT NULL,
                kind TEXT NOT NULL CHECK(kind IN ('file', 'folder')),
                storage_name TEXT UNIQUE,
                size_bytes INTEGER NOT NULL DEFAULT 0 CHECK(size_bytes >= 0),
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                trashed_at TEXT,
                is_favorite INTEGER NOT NULL DEFAULT 0,
                tags_json TEXT NOT NULL DEFAULT '[]',
                CHECK ((kind = 'folder' AND storage_name IS NULL) OR (kind = 'file' AND storage_name IS NOT NULL))
            );
            CREATE INDEX IF NOT EXISTS nodes_parent ON nodes(parent_id, trashed_at);
        """)
