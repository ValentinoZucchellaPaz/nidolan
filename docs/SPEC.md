# NidoLAN v2 — contrato y alcance

## Arquitectura

- `frontend/`: SPA React + Vite. Las rutas de navegación son del cliente; pide datos a `/api`.
- `backend/app/api/`: HTTP, sesión, validación y respuestas JSON.
- `backend/app/services/`: operaciones de Mi Drive y lectura de ubicaciones vinculadas.
- `backend/app/storage/`: SQLite para metadatos y archivos con nombres internos aleatorios en `DATA_DIR`.
- Producción: FastAPI sirve `frontend/dist`; Docker compila React en una etapa Node y ejecuta solo Python.

Una sola persona entra con el usuario y contraseña de `.env`. Todas las rutas `/api` requieren sesión salvo `POST /api/session`; las mutaciones autenticadas exigen `X-CSRF-Token`, obtenido de la respuesta de sesión. Los errores de aplicación devuelven JSON `{"detail":"..."}`.

## API

| Método | Ruta | Resultado |
| --- | --- | --- |
| `POST`, `GET`, `DELETE` | `/api/session` | Entrar, consultar sesión, salir |
| `GET` | `/api/drive`, `/api/drive/{folder_id}` | Carpeta, migas de pan, destinos y entradas |
| `GET` | `/api/recent` | Archivos recientes |
| `POST` | `/api/folders` | Crear carpeta (`name`, `parent_id`) |
| `POST` | `/api/files` | Subir varios campos `upload`, con `parent_id` opcional; informa éxitos y fallos |
| `GET` | `/api/files/{id}` | Metadatos de archivo y carpetas padre (`parents`) |
| `GET` | `/api/files/{id}/download`, `/content` | Descarga o contenido en línea autenticado |
| `PUT` | `/api/nodes/{id}/name`, `/parent`, `/favorite`, `/tags` | Editar nodo gestionado |
| `GET` | `/api/favorites`, `/api/trash` | Favoritos y papelera |
| `POST` | `/api/nodes/{id}/trash`, `/api/trash/{id}/restore` | Enviar a papelera y restaurar |
| `DELETE` | `/api/trash/{id}`, `/api/trash` | Borrado definitivo individual o vaciado manual |
| `GET` | `/api/search?q=...&offset=0&limit=15` | Búsqueda global paginada por nombre; devuelve `query`, `entries`, `total` y `next_offset` |
| `GET` | `/api/sources`, `/api/sources/{id}/entries?path=...` | Ubicaciones y contenido de una carpeta |
| `GET` | `/api/sources/{id}/file?path=...` | Metadatos de archivo vinculado y carpetas padre (`parents`) |
| `GET` | `/api/sources/{id}/download?path=...`, `/content?path=...` | Descarga o contenido en línea vinculado |

## Reglas

- Mi Drive admite carpetas anidadas, renombrar, mover, favoritos, etiquetas, papelera, restauración y borrado definitivo manual. Un conflicto de nombre entre hermanos responde 409; mover una carpeta dentro de sí misma responde 400.
- Las ubicaciones vinculadas se montan `:ro`, no se copian ni se envían a la papelera. Se validan las rutas resueltas y se bloquean enlaces simbólicos que salen de la raíz. Una ubicación desconectada muestra una pantalla explicativa en su raíz.
- Al abrir un archivo se muestra su página de detalles, con la ruta lógica completa dentro de Mi Drive o de la ubicación vinculada. GIF, JPEG, PNG, WebP y PDF se ven en línea y pueden abrirse en otra pestaña; los demás ofrecen una descarga explícita. La búsqueda exige dos caracteres, devuelve hasta 15 resultados por pedido y cuenta todas las coincidencias en las ubicaciones disponibles. `offset` empieza en 0 y `limit` admite de 1 a 15; `next_offset` es `null` cuando termina. Cada entrada de búsqueda incluye `parents` con las carpetas padre navegables. Contar todos los resultados implica recorrer por completo las ubicaciones vinculadas en cada pedido; si cambian los archivos entre pedidos, el total y las posiciones pueden variar.
- El frontend recuerda la vista lista/cuadrícula al navegar. Ordena localmente por nombre o fecha sin repetir la consulta; en lista se usan las columnas y en cuadrícula el selector. Mantiene filtro de carpeta, subidas con progreso, arrastre de archivos sobre Mi Drive, miniaturas, menú de acciones, confirmaciones propias y navegación desde PC o celular. La barra lateral queda fija en escritorio y se abre sobre el contenido en móvil.
- No se implementan usuarios adicionales, compartidos, sincronización, acceso público por Internet ni vídeo en línea.

## Verificación

Las pruebas funcionales cubren sesión/CSRF, operaciones gestionadas, subidas parciales, fuentes de solo lectura, rutas inválidas y fuente desconectada. El build de Vite comprueba TypeScript. La interfaz se verifica en navegador con el contenedor de prueba.
