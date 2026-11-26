# Mi Drive — especificación del explorador

## Objetivo y alcance

Una persona administra archivos desde una PC servidora en la LAN y los abre desde navegador de escritorio o celular. Hay dos espacios: **Mi Drive**, gestionado por la app, y **ubicaciones vinculadas**, carpetas del host montadas en modo solo lectura. La app permite navegar, buscar dentro de la carpeta visible, ordenar, subir, descargar, crear carpetas, renombrar y mover elementos gestionados; también ofrece vista previa de imágenes/PDF, búsqueda global por nombre, cuadrícula, favoritos, etiquetas y papelera recuperable. No incluye compartir ni acceso desde Internet.

## Recorridos y navegación

1. Después de entrar, Inicio muestra ubicaciones y archivos recientes. La barra lateral permite ir a Mi Drive o a cualquier ubicación vinculada.
2. En una carpeta, las migas de pan y Volver permiten regresar; cada carpeta se abre desde toda su fila. En celular la barra lateral se abre desde el encabezado.
3. En Mi Drive, Subir usa la carpeta actual como destino y admite selección múltiple o arrastrar archivos. + Carpeta crea una subcarpeta. El menú `···` permite marcar favoritos, editar etiquetas, renombrar, mover o enviar a la papelera; el destino se elige de las carpetas gestionadas o de la raíz.
4. Un archivo se descarga desde toda la fila; imágenes y PDF también tienen vista previa autenticada. La búsqueda local filtra la carpeta visible y **Buscar** consulta nombres en Mi Drive y las ubicaciones vinculadas. La vista de cuadrícula muestra miniaturas de imágenes. El orden se elige entre nombre y fecha reciente.
5. Una ubicación sin montar sigue visible e informa cómo recuperarla. No bloquea Mi Drive ni otras ubicaciones.
6. La papelera permite restaurar elementos y vaciarla manualmente con confirmación. Al restaurar una carpeta se recuperan sus descendientes enviados junto con ella. No hay borrado automático.

## Contrato HTTP y datos

Todas las rutas siguientes requieren sesión, salvo login y los assets estáticos:

| Método y ruta | Comportamiento |
| --- | --- |
| `GET /` | Inicio y archivos recientes |
| `GET /drive`, `GET /drive/{folder_id}` | Explorar raíz o carpeta gestionada; `?sort=name|date` |
| `POST /folders` | Crear con campos `parent` y `name` |
| `POST /files` | Subir `upload` a `parent` |
| `POST /files/batch` | Subir varios campos `upload` a `parent` |
| `POST /nodes/{id}/rename` | Renombrar con `name` |
| `POST /nodes/{id}/move` | Mover con `destination` (vacío = raíz) |
| `POST /nodes/{id}/favorite` | Alternar el estado de favorito |
| `POST /nodes/{id}/tags` | Guardar etiquetas separadas por comas |
| `GET /favorites` | Listar elementos favoritos |
| `POST /nodes/{id}/trash` | Mover el elemento y sus descendientes activos a la papelera |
| `GET /trash` | Listar elementos recuperables |
| `POST /trash/{id}/restore` | Restaurar un elemento y su subárbol |
| `POST /trash/{id}/delete` | Eliminar definitivamente un elemento de la papelera |
| `POST /trash/empty` | Vaciar definitivamente la papelera |
| `GET /files/{id}/download` | Descargar archivo gestionado |
| `GET /files/{id}/preview` | Página de vista previa de imagen o PDF |
| `GET /files/{id}/content` | Contenido multimedia autenticado en línea |
| `GET /search?q=...` | Búsqueda global por nombre |
| `GET /sources/{id}/{path}` | Explorar carpeta vinculada |
| `GET /source-download/{id}/{path}` | Descargar archivo vinculado |
| `GET /source-preview/{id}/{path}` | Vista previa de imagen o PDF vinculado |
| `GET /source-content/{id}/{path}` | Contenido multimedia vinculado en línea |

`/facultad` y `/facultad-descarga/...` redirigen a las rutas nuevas por compatibilidad. Los nodos gestionados residen en SQLite; los archivos físicos mantienen su nombre interno no predecible en `/data`. La migración `user_version=1` copia los registros de `files` a `nodes` sin mover blobs ni cambiar IDs; la versión 2 agrega `trashed_at` y la versión 3 agrega favoritos y etiquetas. La tabla anterior se conserva para facilitar inspección o recuperación, pero `nodes` pasa a ser la fuente activa.

Una configuración JSON registra `id`, nombre visible y ruta **interna** de cada ubicación. Docker monta la ruta del host en esa ruta interna con `:ro`. Los cambios de configuración requieren reinicio del contenedor. El servidor resuelve y valida cada ruta bajo la raíz correspondiente; un enlace simbólico que sale de ella no se lista ni se descarga.

Los nombres vacíos, `.`/`..`, separadores y NUL son inválidos. Crear, mover o renombrar hacia un nombre existente entre hermanos devuelve conflicto 409. Mover una carpeta a sí misma o bajo una descendiente devuelve 400. Una carpeta inexistente devuelve 404; una fuente sin montar se presenta como desconectada.

## Estados y criterios de aceptación

- Login correcto/incorrecto y logout; todas las operaciones de contenido bloqueadas sin sesión.
- Un archivo previo a la migración sigue en la raíz de Mi Drive, se descarga con el mismo contenido y la migración no duplica registros tras reiniciar.
- Carpetas anidadas, renombre y movimiento funcionan; ciclos y conflictos se rechazan sin alterar datos.
- Fuentes múltiples se navegan sin copiar archivos. Una fuente desconectada no rompe las demás; rutas `..` y symlinks externos no exponen archivos.
- Escritorio y celular permiten llegar a cada ubicación, volver por la ruta, abrir carpetas y descargar pulsando toda la fila. El foco de teclado es visible y los controles tienen nombre accesible.
- Subidas muestran progreso o un error comprensible. Los datos gestionados sobreviven al reinicio del contenedor.

## Próximas funciones, por prioridad

1. **Vídeo:** validar archivos grandes y solicitudes Range antes de habilitar reproducción en línea.
2. **Compartidos:** necesitará definir usuarios, permisos y exposición segura antes de implementarse.
