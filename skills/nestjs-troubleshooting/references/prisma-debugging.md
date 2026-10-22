# Diagnóstico de Prisma

Lee `prisma.config.ts` y el `PrismaService` del proyecto para config, adapter-pg, pool y logging actuales. No copies tamaños de pool o timeouts de documentación antigua.

## Diagnóstico seguro

Registra duración, operación, correlación y código tipado; evita parámetros SQL, credenciales y datos personales. Incluso en local, usa datos sintéticos y logging temporal acotado. SQL puede contener literales sensibles: sanitiza antes de compartirlo. No vuelques `event.params` para depurar.

## Errores

- P2002: constraint único; traduce el conflicto al contrato. Un precheck seguido de insert tiene carrera. Upsert solo si crear/actualizar sea la semántica deseada.
- P2025: escritura sin fila correspondiente; traduce not found/conflicto según scope y precondición. Un `findFirst` previo no elimina la carrera.
- P2003/P2014: revisa FK/relación, pertenencia al scope y orden transaccional. Mantén constraints como garantía final.
- Conflictos transaccionales: reintenta la unidad completa con límite solo si es repetible y el código indica fallo transitorio.

Traduce errores conocidos en el adapter; conserva causalidad segura de errores desconocidos. No expongas errores Prisma crudos al HTTP ni mientas clasificando todo como conflicto de dominio.

## Queries y pool

Mide antes de cambiar: plan de ejecución, número/duración de queries, conexiones activas/idle/en espera y presupuesto total por réplica. Corrige N+1, índices y transacciones que mantienen conexión durante I/O remoto antes de aumentar el pool. Para pruebas con DB, cierra el módulo/Prisma y los recursos que posea al terminar.

`timeout`/`maxWait` corresponden a la forma **interactiva** de `$transaction(async tx => ..., options)`, no a `$transaction([...])`. Configura valores a partir del tiempo real del caso de uso; aumentar el timeout no arregla un deadlock o una promesa sin resolver.

## Drift y migraciones

Usa los comandos del proyecto y la skill `prisma-database-patterns`. Reproduce en DB descartable y conserva el estado original.

- `migrate diff` compara fuentes explícitas; revisa opciones de la versión instalada. `db pull` **reescribe el schema local**: no es un diagnóstico de solo lectura ni una reparación automática.
- No edites migraciones aplicadas, ejecutes `db push` o aceptes reset en bases compartidas para ocultar drift.
- `migrate resolve` marca historial; no ejecuta SQL ni deshace datos. Úsalo después de verificar reparación/estado real y el entorno autorizado.
- Raw SQL siempre parametrizado; tablas/columnas dinámicas desde allowlist, nunca desde entrada externa.
