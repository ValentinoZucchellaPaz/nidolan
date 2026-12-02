"""Busca nombres en Mi Drive y en ubicaciones vinculadas."""

from app.core.config import Settings
from app.services.drive import managed_entry
from app.services.sources import configured_sources, search_source, source_status
from app.storage.database import database_connection

MAX_RESULTS = 100


def search_all(settings: Settings, query: str) -> dict:
    query = query.strip()[:100]
    if len(query) < 2:
        return {"query": query, "entries": [], "truncated": False}
    escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    with database_connection(settings) as db:
        rows = db.execute(
            "SELECT * FROM nodes WHERE trashed_at IS NULL AND name LIKE ? ESCAPE '\\' "
            "ORDER BY name COLLATE NOCASE LIMIT ?",
            (f"%{escaped}%", MAX_RESULTS),
        ).fetchall()
    entries = [managed_entry(item) for item in rows]
    truncated = False
    for source in configured_sources(settings):
        remaining = MAX_RESULTS - len(entries)
        if remaining <= 0:
            truncated = True
            break
        if not source_status(source):
            continue
        found, partial = search_source(source, query, remaining)
        entries.extend(found)
        truncated = truncated or partial
    return {"query": query, "entries": entries, "truncated": truncated}
