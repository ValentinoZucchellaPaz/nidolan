# Pendientes de NidoLAN

Actualizado: 2026-12-02. Esta lista reúne ideas y trabajo futuro; [SPEC.md](SPEC.md) describe el comportamiento actual. El orden es tentativo. Marcamos cada tarea al terminarla y anotamos acá las decisiones que afecten su alcance.

## Búsqueda

- [x] **Renovar la página de búsqueda.** Se busca al pulsar el botón, sin debounce; la consulta se recorta y queda en la URL. Hay estados inicial, vacío, de carga con skeleton y de error. Las respuestas de consultas anteriores no reemplazan resultados nuevos.
- [x] **Mostrar ubicaciones y carpetas padre.** Los resultados se agrupan bajo un encabezado por ubicación. Cada fila muestra sus carpetas padre como enlaces; las rutas largas conservan las dos primeras y la última carpeta, con `...` en el medio. La API entrega identificadores de Mi Drive o rutas relativas de ubicaciones vinculadas para navegar.
- [x] **Paginar los resultados.** La API devuelve hasta 15 entradas por pedido, el total exacto y `next_offset`. «Cargar más» pide solo el lote siguiente y lo agrega a los resultados visibles; si falla, conserva la lista y permite reintentar. Ya no rigen los límites anteriores de 100 resultados globales y 20.000 entradas recorridas por ubicación.
- [ ] **Comprobar carpetas anidadas como resultados.** En Mi Drive y Facultad (y en cada carpeta particular) la busqueda es solo sobre ese nivel. Ver si conviene dejar asi o hacer que haga una busqueda en profundidad de esa carpeta buscando el resultado actual (en ese caso revisar debounce).
- [ ] **Medir el costo en ubicaciones grandes.** El total exacto requiere recorrer por completo cada ubicación vinculada disponible en cada pedido. Medir tiempos con árboles grandes antes de considerar un índice; mantener la búsqueda por nombre.

## Funciones y experiencia

- [ ] **Miniaturas de PDF y otros formatos.** Empezar por la primera página de los PDF en la cuadrícula, con carga diferida y el ícono actual como alternativa si falla. Evaluar costo y caché antes de sumar otros formatos; no generar miniaturas de todo el Drive al abrir una carpeta.
- [ ] **Subir carpetas enteras.** Permitir elegir una carpeta y conservar su estructura dentro de Mi Drive. Definir qué pasa con carpetas vacías, nombres repetidos, rutas inválidas y fallos parciales. El arrastre de carpetas desde el sistema puede venir después del selector si requiere compatibilidad adicional.
- [ ] **Pulir la subida múltiple por arrastre.** El selector, el arrastre sobre Mi Drive y `POST /api/files` ya aceptan varios archivos. Verificar el flujo real en navegador y mejorar la lista previa, el progreso y los mensajes de fallos parciales si hace falta; evitar reemplazar silenciosamente archivos ya elegidos al agregar otra tanda.
- [ ] **Selección múltiple y acciones en lote en Mi Drive.** Seleccionar archivos y carpetas con mouse y teclado, mostrar cuántos hay seleccionados y permitir acciones como mover a papelera. Después, mover el conjunto a una carpeta mediante arrastre o una acción del menú. Definir conflictos, carpetas descendientes y resultados parciales. Las ubicaciones vinculadas siguen siendo de solo lectura.
- [ ] **Espacio ocupado.** Mostrar primero el total de blobs de Mi Drive, aclarando que la papelera sigue ocupando espacio hasta el borrado definitivo. Si se agrega tamaño de ubicaciones vinculadas, mostrarlo por separado: calcularlo recursivamente puede tardar y esos archivos no están duplicados en Mi Drive.
- [ ] **Refactor general de React.** Revisar páginas, componentes, estado y llamadas a la API para mejorar cohesión, reducir duplicación y acotar código innecesario. Empezar por dividir `BrowserPage.tsx` por responsabilidades (subida, navegación, acciones y diálogos), sin crear componentes para cada detalle visual. Mantener los flujos actuales y verificar cada cambio pequeño.
- [ ] **Organizar los estilos del frontend.** `app.css`, `features.css` y `react.css` no indican bien qué contiene cada uno. Revisar sus reglas, quitar estilos y overrides obsoletos, dar nombres claros a los archivos y agrupar estilos por área o componente cuando ayude a encontrarlos. Dejar el CSS fuente legible y conservar el comportamiento responsive.

## Autenticación y usuarios (etapa futura)

- [ ] **Cuentas guardadas en SQLite.** Reemplazar el usuario único configurado en `.env` por usuarios con contraseña hasheada, sesiones asociadas a cada cuenta y un flujo administrado para crear usuarios. Definir recuperación o cambio de contraseña y el destino de la cuenta actual antes de migrar.
- [ ] **Permisos y separación de datos.** Decidir si Mi Drive es privado por usuario o compartido, quién puede ver cada ubicación vinculada y quién administra las cuentas. Aplicar esas reglas en cada endpoint y operación sobre archivos, además de la interfaz. No asumir que tener varios usuarios habilita acceso desde Internet: eso requiere HTTPS y un diseño de exposición aparte.

## Seguridad de red y transferencias (etapa futura)

- [ ] **Cerrar la exposición por defecto.** `compose.yaml` publica el puerto en `0.0.0.0` si falta `BIND_ADDRESS`. Usar loopback como valor seguro, habilitar el acceso LAN solo con una configuración explícita y comprobar desde qué interfaces se puede entrar. Prever cómo detener o bloquear el servicio al conectar la PC a una red pública; revisar las reglas reales de Docker y del firewall.
- [ ] **HTTPS entre el navegador y el servidor.** Elegir una dirección estable y certificados que PC y celular validen sin ignorar advertencias. Poner terminación TLS delante de FastAPI (por ejemplo, un proxy sencillo), servir página, API, subidas y descargas por HTTPS y evitar que el puerto HTTP quede accesible desde la red. Para acceso fuera de casa, evaluar primero una VPN privada en vez de publicar NidoLAN directamente en Internet.
- [ ] **Endurecer la sesión al habilitar HTTPS.** Activar `Secure` en la cookie (`SessionMiddleware` hoy usa `https_only=False`), revisar duración de sesión y cabeceras de seguridad, y verificar login, cierre de sesión, CSRF, vista previa y descargas desde PC y celular. Considerar HSTS solo cuando el nombre y HTTPS funcionen de forma estable.
- [ ] **Investigar el aviso del navegador.** Guardar el texto exacto de la consola y reproducirlo para identificar si se debe a un contexto HTTP no seguro, contenido mixto u otra causa. Registrar la corrección y comprobar que el aviso desaparezca; no asumir que el mensaje silencioso explica por sí solo todos los riesgos de transporte.

## Mejoras detectadas al revisar el código

- [ ] **Respaldo y restauración.** Documentar y probar una forma simple de respaldar juntos `DATA_DIR` y la base SQLite de `STATE_DIR`, y de restaurarlos. Son las dos partes necesarias para recuperar Mi Drive; las ubicaciones vinculadas permanecen en el host y requieren su propio respaldo.
- [ ] **Carga de destinos para mover.** `list_drive()` arma la ruta de _todas_ las carpetas en cada consulta, aunque el usuario no abra el diálogo de mover. Obtener estos destinos solo cuando se necesitan y evitar recalcular rutas repetidas si la cantidad de carpetas crece.
- [ ] **Consistencia del borrado definitivo.** Revisar qué ocurre si se elimina el registro de SQLite pero falla el borrado de un blob, sobre todo antes de añadir operaciones en lote. Definir una recuperación sencilla para archivos huérfanos sin tocar datos de ubicaciones vinculadas.

## Orden sugerido

1. Cerrar la exposición accidental del puerto y diseñar HTTPS antes de usar NidoLAN en redes no confiables.
2. Verificar las carpetas anidadas como resultados y medir el costo de la búsqueda en ubicaciones grandes.
3. Verificar y pulir la subida múltiple; documentar respaldos.
4. Refactorizar React y CSS en pasos pequeños y agregar miniaturas de PDF.
5. Incorporar selección múltiple y acciones en lote; después, subida de carpetas.
6. Mostrar espacio ocupado y optimizar consultas o recorridos cuando haya una medición que lo justifique.
7. Diseñar el modelo de usuarios y permisos antes de cambiar la autenticación; implementarlo como una etapa propia.

## Más adelante (sin prioridad)

- [ ] **Renovar la paleta de colores y agregar modo día/noche.** Definir colores coherentes para ambos modos, cuidar el contraste y recordar la preferencia elegida entre visitas.
- [ ] **Pulir los estilos generales.** Revisar tipografía, espaciados, tamaños, estados interactivos y consistencia visual entre escritorio y móvil, sin cambiar los flujos de uso.
