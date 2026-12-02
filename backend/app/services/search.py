"""Busca nombres en Mi Drive y en ubicaciones vinculadas."""

from app.core.config import Settings
from app.services.drive import breadcrumbs, managed_entry
from app.services.sources import configured_sources, search_source, source_status
from app.storage.database import database_connection


def search_all(settings: Settings, query: str, offset: int = 0, limit: int = 15) -> dict:
    query = query.strip()[:100]
    if len(query) < 2:
        return {"query": query, "entries": [], "total": 0, "next_offset": None}
    escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    where = "trashed_at IS NULL AND name LIKE ? ESCAPE '\\'"
    with database_connection(settings) as db:
        pattern = f"%{escaped}%"
        drive_total = db.execute(f"SELECT COUNT(*) FROM nodes WHERE {where}", (pattern,)).fetchone()[0]
        rows = db.execute(
            f"SELECT * FROM nodes WHERE {where} ORDER BY name COLLATE NOCASE, id LIMIT ? OFFSET ?",
            (pattern, limit, offset),
        ).fetchall() if offset < drive_total else []
        entries = []
        for item in rows:
            entry = managed_entry(item)
            entry["parents"] = [
                {"name": parent["name"], "id": parent["id"], "path": None}
                for parent in breadcrumbs(db, item["parent_id"])
            ]
            entries.append(entry)
    total = drive_total
    for source in configured_sources(settings):
        if not source_status(source):
            continue
        found, count = search_source(source, query, max(0, offset - total), limit - len(entries))
        entries.extend(found)
        total += count
    next_offset = offset + len(entries)
    return {
        "query": query,
        "entries": entries,
        "total": total,
        "next_offset": next_offset if next_offset < total else None,
    }
