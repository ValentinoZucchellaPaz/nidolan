# NidoLAN

Nube personal para una sola persona en la red local. **Mi Drive** guarda archivos administrados por NidoLAN; las **ubicaciones vinculadas** muestran carpetas del host en solo lectura, sin copiarlas. Incluye carpetas, subidas múltiples, descargas, vista previa de imágenes y PDF, búsqueda por nombre, favoritos, etiquetas y papelera manual.

## Estructura

```text
frontend/          React, Vite y estilos
  src/api/          cliente HTTP y tipos
  src/components/   interfaz compartida
  src/pages/        pantallas
backend/           FastAPI
  app/api/          rutas, sesión y contratos JSON
  app/services/     reglas de Mi Drive, búsqueda y ubicaciones
  app/storage/      SQLite y blobs gestionados
  app/core/         configuración y errores
tests/             pruebas funcionales de la API
v1/                implementación anterior, solo como referencia
```

React pide JSON a `/api` cuando necesita información o hace cambios. FastAPI entrega también el build estático de Vite en producción: **un solo contenedor y un solo puerto**. Node se usa para desarrollar y compilar el frontend; no queda como servidor de producción. El contrato de rutas está en [docs/SPEC.md](docs/SPEC.md) y las próximas tareas en [docs/PENDIENTES.md](docs/PENDIENTES.md).

## Iniciar con Docker

Necesitás Docker y el plugin Compose. En CachyOS/Arch, seguí también [docs/CACHYOS.md](docs/CACHYOS.md).

```bash
cp .env.cachyos.example .env  # en Debian/Ubuntu: cp .env.example .env
install -d -m 700 .selfdrive/data .selfdrive/state  # ajustá estas rutas a tu .env
openssl rand -hex 32
```

Editá `.env`: definí `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SESSION_SECRET` (la clave generada), `DATA_DIR` y `STATE_DIR`. `LIBRARY_PATH` debe ser una carpeta existente del host. Comprobá `PUID` y `PGID` con `id -u` e `id -g`. El usuario y contraseña son únicos y fijos en `.env`; la contraseña no se guarda en SQLite.

```bash
docker compose up -d --build
docker compose ps
```

Abrí `http://127.0.0.1:8080` o la IP y puerto definidos en `.env`. Para entrar desde otro equipo de la LAN, poné la IP local del servidor en `BIND_ADDRESS`. No expongas este HTTP directamente a Internet.

### Vincular otras carpetas

Copiá `sources.example.json` a `sources.json` y usá `SOURCES_CONFIG=./sources.json` en `.env`. Cada entrada tiene `id`, `name` y una ruta **dentro del contenedor**. Copiá `compose.sources.example.yaml` a `compose.override.yaml` y montá cada carpeta del host en esa ruta con `:ro`. Reiniciá con `docker compose up -d --force-recreate`. Ambos archivos locales están ignorados por Git.

### Datos de v1

`v1/` conserva el código anterior como referencia y no se ejecuta. La v2 no migra datos ni necesita conservarlos. Para empezar con Mi Drive vacío, configurá directorios **nuevos y distintos, fuera de `LIBRARY_PATH`**, en `DATA_DIR` y `STATE_DIR`; no modifiques ni borres la carpeta vinculada. Si reutilizás los directorios anteriores, la base existente puede contener archivos visibles en v2. Los blobs gestionados viven en `DATA_DIR` y SQLite en `STATE_DIR`; las ubicaciones vinculadas permanecen en sus carpetas originales.

## Desarrollo

En dos terminales:

```bash
python -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
PYTHONPATH=backend ADMIN_USERNAME=admin ADMIN_PASSWORD=desarrollo SESSION_SECRET=abcdefghijklmnopqrstuvwxyz0123456789 DATA_DIR=.selfdrive/data STATE_DIR=.selfdrive/state LIBRARY_DIR=/ruta/de/lectura .venv/bin/uvicorn app.main:create_app --factory --reload
```

```bash
cd frontend
npm ci
npm run dev
```

Vite abre `http://127.0.0.1:5173` y pasa `/api` a FastAPI en `127.0.0.1:8000`. Para verificar: `PYTHONPATH=backend .venv/bin/pytest` y `cd frontend && npm run build`. Usá valores de desarrollo propios; nunca subas `.env`, bases ni archivos personales a Git.

## Límites

No hay varios usuarios, compartidos, sincronización ni reproducción de vídeo en línea. La búsqueda compara nombres, no contenido. La sesión usa una cookie sobre HTTP local; el acceso remoto futuro requiere HTTPS y un diseño de permisos.

Licencia MIT: [LICENSE](LICENSE).
