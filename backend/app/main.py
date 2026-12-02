"""Crea FastAPI, registra la API y sirve el build estático de React."""

from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware

from app.api.auth import router as auth_router
from app.api.drive import router as drive_router
from app.api.search import router as search_router
from app.api.sources import router as sources_router
from app.core.config import Settings
from app.core.errors import AppError
from app.services.sources import configured_sources
from app.storage.database import setup_storage

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"


def create_app(settings: Settings | None = None) -> FastAPI:
    config = settings or Settings.from_env()
    if not config.username:
        raise RuntimeError("ADMIN_USERNAME no puede estar vacío.")
    configured_sources(config)
    setup_storage(config)
    app = FastAPI(title="NidoLAN", docs_url=None, redoc_url=None)
    app.state.settings = config
    app.add_middleware(SessionMiddleware, secret_key=config.session_secret, same_site="lax", https_only=False)

    @app.exception_handler(AppError)
    def app_error(request: Request, exc: AppError):
        return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)

    app.include_router(auth_router)
    app.include_router(drive_router)
    app.include_router(sources_router)
    app.include_router(search_router)
    if (FRONTEND_DIST / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def frontend(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(404, "Ruta no encontrada.")
        if full_path == "nidolan-icon.png" and (FRONTEND_DIST / full_path).is_file():
            return FileResponse(FRONTEND_DIST / full_path)
        index = FRONTEND_DIST / "index.html"
        if not index.is_file():
            raise HTTPException(503, "Compilá el frontend para abrir NidoLAN.")
        return FileResponse(index)

    return app
