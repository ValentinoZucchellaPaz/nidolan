from __future__ import annotations

import json
import os
from pathlib import Path
from urllib.parse import quote

from fastapi import APIRouter, Depends, Request

from app.auth import current_user
from app.db import database_connection
from app.media import preview_mime_type
from app.sources import configured_sources, source_status
from app.views import describe_entry, render


router = APIRouter(dependencies=[Depends(current_user)])
MAX_RESULTS = 100
MAX_SOURCE_ENTRIES = 20_000


def _managed_results(settings, query: str, remaining: int) -> list[dict]:
    if remaining <= 0:
        return []
    escaped_query = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    pattern = f"%{escaped_query}%"
    with database_connection(settings) as db:
        rows = db.execute(
            "SELECT * FROM nodes WHERE trashed_at IS NULL AND name LIKE ? ESCAPE '\\' "
            "ORDER BY name COLLATE NOCASE LIMIT ?",
            (pattern, remaining),
        ).fetchall()
    results = []
    for item in rows:
        is_folder = item["kind"] == "folder"
        entry = describe_entry(
            item["name"],
            is_folder,
            item["size_bytes"],
            f"/drive/{item['id']}" if is_folder else f"/files/{item['id']}/download",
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
        entry["location"] = "Mi Drive"
        results.append(entry)
    return results


def _source_results(source: dict, query: str, remaining: int) -> tuple[list[dict], bool]:
    root = Path(source["path"]).resolve()
    if not root.is_dir() or remaining <= 0:
        return [], False
    results = []
    visited = 0
    truncated = False
    folded_query = query.casefold()
    try:
        for current, directories, files in os.walk(root, followlinks=False):
            current_path = Path(current)
            safe_directories = []
            for name in directories:
                candidate_directory = current_path / name
                if candidate_directory.is_symlink():
                    continue
                try:
                    candidate_directory.resolve(strict=True).relative_to(root)
                except (OSError, ValueError, RuntimeError):
                    continue
                safe_directories.append(name)
            directories[:] = safe_directories
            for name, is_directory in [(name, True) for name in directories] + [(name, False) for name in files]:
                candidate = current_path / name
                visited += 1
                if visited > MAX_SOURCE_ENTRIES:
                    truncated = True
                    return results, truncated
                if candidate.is_symlink() or folded_query not in name.casefold():
                    continue
                try:
                    info = candidate.stat()
                    relative = candidate.relative_to(root).as_posix()
                    candidate.resolve(strict=True).relative_to(root)
                except (OSError, ValueError, RuntimeError):
                    continue
                encoded_path = quote(relative, safe="/")
                entry = describe_entry(
                    name,
                    is_directory,
                    0 if is_directory else info.st_size,
                    f"/sources/{source['id']}/{encoded_path}" if is_directory
                    else f"/source-download/{source['id']}/{encoded_path}",
                    info.st_mtime,
                )
                if not is_directory and preview_mime_type(name):
                    entry["preview_url"] = f"/source-preview/{source['id']}/{encoded_path}"
                    entry["content_url"] = f"/source-content/{source['id']}/{encoded_path}"
                entry["location"] = source["name"]
                results.append(entry)
                if len(results) >= remaining:
                    return results, True
    except OSError:
        return results, True
    return results, truncated


@router.get("/search")
def global_search(request: Request, user: str = Depends(current_user), q: str = ""):
    query = q.strip()[:100]
    settings = request.app.state.settings
    sources = configured_sources(settings)
    results: list[dict] = []
    truncated = False
    if len(query) >= 2:
        results = _managed_results(settings, query, MAX_RESULTS)
        for source in sources:
            remaining = MAX_RESULTS - len(results)
            if remaining <= 0:
                truncated = True
                break
            if not source_status(source):
                continue
            matches, source_truncated = _source_results(source, query, remaining)
            results.extend(matches)
            truncated = truncated or source_truncated
    return render(
        request,
        "search.html",
        title="Buscar",
        sources=sources,
        source_status=source_status,
        active="search",
        query=query,
        results=results,
        truncated=truncated,
    )
