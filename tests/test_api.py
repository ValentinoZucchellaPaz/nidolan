"""Flujos completos de la API y protección de archivos del host."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


@pytest.fixture
def client(tmp_path: Path):
    library = tmp_path / "faculty"
    library.mkdir()
    settings = Settings(
        username="admin",
        password="contraseña segura ñ",
        session_secret="a" * 32,
        data_dir=tmp_path / "data",
        state_dir=tmp_path / "state",
        library_dir=library,
    )
    return TestClient(create_app(settings)), settings


def login(client: TestClient) -> dict:
    response = client.post("/api/session", json={"username": "admin", "password": "contraseña segura ñ"})
    assert response.status_code == 200
    return {"X-CSRF-Token": response.json()["csrf_token"]}


def test_session_and_csrf(client):
    http, _ = client
    assert http.get("/api/drive").status_code == 401
    assert http.post("/api/session", json={"username": "admin", "password": "mal"}).status_code == 401
    headers = login(http)
    assert http.get("/api/session").json()["username"] == "admin"
    assert http.post("/api/folders", json={"name": "Redes"}).status_code == 403
    assert http.post("/api/folders", headers=headers, json={"name": "Redes"}).status_code == 201
    assert http.delete("/api/session", headers=headers).status_code == 204
    assert http.get("/api/drive").status_code == 401


def test_drive_files_search_favorites_and_trash(client):
    http, settings = client
    headers = login(http)
    folder_id = http.post("/api/folders", headers=headers, json={"name": "Facu"}).json()["id"]
    other_id = http.post("/api/folders", headers=headers, json={"name": "Otra"}).json()["id"]
    result = http.post("/api/files", headers=headers, data={"parent_id": folder_id}, files=[("upload", ("apunte ñ.pdf", b"%PDF-1.7", "application/pdf"))])
    assert result.status_code == 200
    file_id = result.json()["uploaded"][0]["id"]
    assert http.get(f"/api/drive/{folder_id}").json()["entries"][0]["name"] == "apunte ñ.pdf"
    assert http.get(f"/api/files/{file_id}/download").content == b"%PDF-1.7"
    assert http.get(f"/api/files/{file_id}/content").headers["content-type"].startswith("application/pdf")
    assert http.put(f"/api/nodes/{file_id}/name", headers=headers, json={"name": "final.pdf"}).status_code == 204
    assert http.put(f"/api/nodes/{file_id}/parent", headers=headers, json={"parent_id": other_id}).status_code == 204
    assert http.put(f"/api/nodes/{folder_id}/parent", headers=headers, json={"parent_id": folder_id}).status_code == 400
    assert http.put(f"/api/nodes/{file_id}/favorite", headers=headers, json={"favorite": True}).status_code == 204
    assert http.put(f"/api/nodes/{file_id}/tags", headers=headers, json={"tags": ["facultad", "pdf"]}).status_code == 204
    assert http.get("/api/favorites").json()[0]["tags"] == ["facultad", "pdf"]
    assert http.get("/api/search", params={"q": "final"}).json()["entries"][0]["id"] == file_id
    assert http.post(f"/api/nodes/{other_id}/trash", headers=headers).status_code == 204
    assert http.get("/api/trash").json()[0]["id"] == other_id
    assert http.post(f"/api/trash/{other_id}/restore", headers=headers).status_code == 204
    assert http.get(f"/api/drive/{other_id}").json()["entries"][0]["id"] == file_id
    assert http.post(f"/api/nodes/{other_id}/trash", headers=headers).status_code == 204
    assert http.delete(f"/api/trash/{other_id}", headers=headers).status_code == 204
    assert not list(settings.data_dir.glob("*.bin"))
    assert http.get(f"/api/files/{file_id}/download").status_code == 404


def test_search_pages_across_drive_and_source_with_parent_paths(client):
    http, settings = client
    headers = login(http)
    drive_parent = http.post("/api/folders", headers=headers, json={"name": "Cuatrimestre"}).json()["id"]
    drive_child = http.post("/api/folders", headers=headers, json={"name": "Redes", "parent_id": drive_parent}).json()["id"]
    for index in range(10):
        http.post(
            "/api/files", headers=headers, data={"parent_id": drive_child},
            files=[("upload", (f"apunte-{index:02}.txt", b"dato", "text/plain"))],
        )
    linked = settings.library_dir / "Materia" / "Unidad"
    linked.mkdir(parents=True)
    for index in range(20):
        (linked / f"apunte-{index:02}.txt").write_text("dato")

    first = http.get("/api/search", params={"q": "  apunte  "}).json()
    assert first["query"] == "apunte"
    assert first["total"] == 30
    assert first["next_offset"] == 15
    assert len(first["entries"]) == 15
    assert [item["location"] for item in first["entries"]] == ["Mi Drive"] * 10 + ["Facultad"] * 5
    assert first["entries"][0]["parents"] == [
        {"name": "Cuatrimestre", "id": drive_parent, "path": None},
        {"name": "Redes", "id": drive_child, "path": None},
    ]
    assert first["entries"][10]["parents"] == [
        {"name": "Materia", "id": None, "path": "Materia"},
        {"name": "Unidad", "id": None, "path": "Materia/Unidad"},
    ]
    drive_file = first["entries"][0]
    assert http.get(f"/api/files/{drive_file['id']}").json()["parents"] == drive_file["parents"]
    source_file = first["entries"][10]
    assert http.get(
        "/api/sources/facultad/file", params={"path": source_file["path"]}
    ).json()["parents"] == source_file["parents"]

    second = http.get("/api/search", params={"q": "apunte", "offset": 15, "limit": 15}).json()
    assert second["total"] == 30
    assert second["next_offset"] is None
    assert len(second["entries"]) == 15
    assert all(item["location"] == "Facultad" for item in second["entries"])
    keys = [item["id"] or item["path"] for item in first["entries"] + second["entries"]]
    assert len(keys) == len(set(keys)) == 30

    assert http.get("/api/search", params={"q": "inexistente"}).json() == {
        "query": "inexistente", "entries": [], "total": 0, "next_offset": None,
    }
    assert http.get("/api/search", params={"q": "apunte", "offset": -1}).status_code == 422
    assert http.get("/api/search", params={"q": "apunte", "limit": 16}).status_code == 422
    assert http.get("/api/search", params={"q": "apunte", "limit": 0}).status_code == 422


def test_search_skips_trash_offline_source_and_symlinks(client, tmp_path: Path):
    http, settings = client
    headers = login(http)
    folder_id = http.post("/api/folders", headers=headers, json={"name": "apunte viejo"}).json()["id"]
    assert http.post(f"/api/nodes/{folder_id}/trash", headers=headers).status_code == 204
    outside = tmp_path / "apunte privado.txt"
    outside.write_text("privado")
    (settings.library_dir / "apunte enlace.txt").symlink_to(outside)
    assert http.get("/api/search", params={"q": "apunte"}).json()["total"] == 0
    (settings.library_dir / "apunte enlace.txt").unlink()
    settings.library_dir.rmdir()
    assert http.get("/api/search", params={"q": "apunte"}).json()["total"] == 0


def test_batch_upload_reports_partial_failure(client):
    http, _ = client
    headers = login(http)
    result = http.post("/api/files", headers=headers, files=[
        ("upload", ("uno.txt", b"1", "text/plain")),
        ("upload", ("uno.txt", b"2", "text/plain")),
    ]).json()
    assert len(result["uploaded"]) == 1
    assert result["failed"][0]["status_code"] == 409


def test_linked_source_stays_read_only_and_blocks_escape(client, tmp_path: Path):
    http, settings = client
    library = settings.library_dir
    (library / "Redes").mkdir()
    (library / "Redes" / "apunte.txt").write_text("original")
    outside = tmp_path / "secret.txt"
    outside.write_text("privado")
    (library / "escape").symlink_to(outside)
    login(http)
    listing = http.get("/api/sources/facultad/entries", params={"path": "Redes"}).json()
    assert listing["entries"][0]["name"] == "apunte.txt"
    assert http.get("/api/sources/facultad/download", params={"path": "Redes/apunte.txt"}).content == b"original"
    assert http.get("/api/sources/facultad/download", params={"path": "escape"}).status_code == 404
    assert http.get("/api/sources/facultad/download", params={"path": "../secret.txt"}).status_code == 404
    assert http.post("/api/sources/facultad/entries", json={}).status_code == 405
    assert (library / "Redes" / "apunte.txt").read_text() == "original"


def test_disconnected_source_has_explanatory_root(client):
    http, settings = client
    settings.library_dir.rmdir()
    login(http)
    root = http.get("/api/sources/facultad/entries").json()
    assert root["offline"] is True
    assert http.get("/api/sources/facultad/entries", params={"path": "Redes"}).status_code == 503
    assert http.get("/api/drive").status_code == 200

