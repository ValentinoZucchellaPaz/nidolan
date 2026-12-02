# Pendientes de NidoLAN

Actualizado: 2026-12-02. Esta lista reúne ideas y trabajo futuro; [SPEC.md](SPEC.md) describe el comportamiento actual. El orden es tentativo. Marcamos cada tarea al terminarla y anotamos acá las decisiones que afecten su alcance.

## Funciones y experiencia

- [ ] **Miniaturas de PDF y otros formatos.** Empezar por la primera página de los PDF en la cuadrícula, con carga diferida y el ícono actual como alternativa si falla. Evaluar costo y caché antes de sumar otros formatos; no generar miniaturas de todo el Drive al abrir una carpeta.
- [ ] **Subir carpetas enteras.** Permitir elegir una carpeta y conservar su estructura dentro de Mi Drive. Definir qué pasa con carpetas vacías, nombres repetidos, rutas inválidas y fallos parciales. El arrastre de carpetas desde el sistema puede venir después del selector si requiere compatibilidad adicional.
- [ ] **Pulir la subida múltiple por arrastre.** El selector, el arrastre sobre Mi Drive y `POST /api/files` ya aceptan varios archivos. Verificar el flujo real en navegador y mejorar la lista previa, el progreso y los mensajes de fallos parciales si hace falta; evitar reemplazar silenciosamente archivos ya elegidos al agregar otra tanda.
- [ ] **Selección múltiple y acciones en lote en Mi Drive.** Seleccionar archivos y carpetas con mouse y teclado, mostrar cuántos hay seleccionados y permitir acciones como mover a papelera. Después, mover el conjunto a una carpeta mediante arrastre o una acción del menú. Definir conflictos, carpetas descendientes y resultados parciales. Las ubicaciones vinculadas siguen siendo de solo lectura.
- [ ] **Espacio ocupado.** Mostrar primero el total de blobs de Mi Drive, aclarando que la papelera sigue ocupando espacio hasta el borrado definitivo. Si se agrega tamaño de ubicaciones vinculadas, mostrarlo por separado: calcularlo recursivamente puede tardar y esos archivos no están duplicados en Mi Drive.
- [ ] **Refactor del frontend.** Dividir `BrowserPage.tsx` por responsabilidades (subida, navegación, acciones y diálogos) sin crear componentes para cada detalle visual. Revisar estados compartidos, eliminar estilos y código obsoletos, y ordenar los CSS fuente para que sean legibles. Mantener el comportamiento responsive y verificar los flujos principales después de cada cambio pequeño.

## Autenticación y usuarios (etapa futura)

- [ ] **Cuentas guardadas en SQLite.** Reemplazar el usuario único configurado en `.env` por usuarios con contraseña hasheada, sesiones asociadas a cada cuenta y un flujo administrado para crear usuarios. Definir recuperación o cambio de contraseña y el destino de la cuenta actual antes de migrar.
- [ ] **Permisos y separación de datos.** Decidir si Mi Drive es privado por usuario o compartido, quién puede ver cada ubicación vinculada y quién administra las cuentas. Aplicar esas reglas en cada endpoint y operación sobre archivos, además de la interfaz. No asumir que tener varios usuarios habilita acceso desde Internet: eso requiere HTTPS y un diseño de exposición aparte.

## Mejoras detectadas al revisar el código

- [ ] **Respaldo y restauración.** Documentar y probar una forma simple de respaldar juntos `DATA_DIR` y la base SQLite de `STATE_DIR`, y de restaurarlos. Son las dos partes necesarias para recuperar Mi Drive; las ubicaciones vinculadas permanecen en el host y requieren su propio respaldo.
- [ ] **Carga de destinos para mover.** `list_drive()` arma la ruta de *todas* las carpetas en cada consulta, aunque el usuario no abra el diálogo de mover. Obtener estos destinos solo cuando se necesitan y evitar recalcular rutas repetidas si la cantidad de carpetas crece.
- [ ] **Búsqueda en ubicaciones vinculadas grandes.** Hoy recorre el árbol de archivos al buscar, con límite de 20.000 entradas por ubicación y 100 resultados globales. Revisar tiempos y comunicar claramente resultados incompletos antes de considerar un índice; mantener el alcance de búsqueda por nombre.
- [ ] **Consistencia del borrado definitivo.** Revisar qué ocurre si se elimina el registro de SQLite pero falla el borrado de un blob, sobre todo antes de añadir operaciones en lote. Definir una recuperación sencilla para archivos huérfanos sin tocar datos de ubicaciones vinculadas.

## Orden sugerido

1. Verificar y pulir la subida múltiple; documentar respaldos.
2. Refactorizar la pantalla de archivos en pasos pequeños y agregar miniaturas de PDF.
3. Incorporar selección múltiple y acciones en lote; después, subida de carpetas.
4. Mostrar espacio ocupado y optimizar consultas o recorridos cuando haya una medición que lo justifique.
5. Diseñar el modelo de usuarios y permisos antes de cambiar la autenticación; implementarlo como una etapa propia.
