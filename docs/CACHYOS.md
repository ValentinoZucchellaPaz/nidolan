# Ejecutar NidoLAN en CachyOS / Arch

La aplicación usa el mismo contenedor que Debian/Ubuntu. Instalá Docker y Compose si todavía faltan:

```bash
sudo pacman -Syu docker docker-compose
sudo systemctl enable --now docker.service
sudo usermod -aG docker "$USER"
```

Cerrá sesión y volvé a entrar para aplicar el grupo `docker`. Comprobá `docker compose version` y `docker ps`.

Desde la raíz del repositorio:

```bash
cp .env.cachyos.example .env
install -d -m 700 .selfdrive/data .selfdrive/state
openssl rand -hex 32
```

Editá `.env`: elegí usuario y contraseña, pegá la clave aleatoria en `SESSION_SECRET`, verificá `PUID`/`PGID` con `id`, y configurá `LIBRARY_PATH` con una carpeta existente. Se monta en solo lectura. Si querés empezar v2 sin los archivos gestionados de v1, elegí directorios nuevos para `DATA_DIR` y `STATE_DIR`, fuera de `LIBRARY_PATH`; **no borres la carpeta vinculada**.

```bash
docker compose up -d --build
docker compose ps
```

Abrí `http://127.0.0.1:8080`. Para acceder desde otro equipo de la LAN, poné la IP local de esta PC en `BIND_ADDRESS` y recreá el servicio. No abras el puerto a Internet mediante port forwarding, UPnP o DMZ. Más detalles de estructura y desarrollo: [README.md](../README.md).
