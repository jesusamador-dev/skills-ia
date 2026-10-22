# Queries, aislamiento y transacciones

## Tenant y soft delete

Determina el alcance real del modelo: tenant, cuenta, catálogo global o infraestructura. En operaciones de datos de tenant, el contexto procede de identidad/guard validado o del flujo interno autorizado; no del body sin validar.

- Incluye el scope en lecturas **y escrituras**, relaciones, agregaciones, counts, raw SQL y operaciones bulk. Un UUID no autoriza acceso.
- Si el modelo usa soft delete, excluye eliminados en el contrato normal; restauración, auditoría y purga tienen contratos explícitos. No inventes `deletedAt` en tablas que no lo tienen.
- El port debe recibir el contexto requerido. Un `findById(id)` global seguido de check no reemplaza el filtrado de persistencia en un port nuevo.
- Construye filtros permitidos de forma explícita. No aceptes `Prisma.WhereInput` del transporte ni hagas spread de datos externos después del filtro obligatorio.
- Verifica pertenencia de referencias al mismo scope, también al insertar. Usa constraints compuestos cuando una FK simple no proteja la invariante.

## Lecturas acotadas

Valida enteros positivos y un máximo de página/tamaño; aplica límites también en callers internos. Ordena de forma estable con desempate único (p. ej. fecha + id); para datasets grandes usa cursor y lotes acotados. Un `count` paralelo a una página puede observar otro estado: usa snapshot transaccional solo si el contrato exige consistencia entre ambos.

Evita N+1 mediante `select`/`include` acotados o batches con `in` de tamaño limitado. Limita tanto padres como relaciones potencialmente grandes. Un loop sobre páginas acotadas es válido; no cargues toda una tabla para evitar un loop. Deriva índices de filtros/orden reales y valida el plan de ejecución.

## Escrituras y conflictos

- Mapea campos persistibles explícitamente; no hagas upsert indiscriminado de `toPrimitives()` que pueda sobrescribir ownership, auditoría o campos calculados.
- Para cambios con precondición, incluye estado/versión/scope en la escritura condicional y comprueba filas afectadas. `findFirst` seguido de `update` permite carreras.
- Un constraint único es la garantía de unicidad. Traduce P2002/P2025/P2003 en infraestructura según el contrato; un precheck solo mejora el mensaje, no elimina la carrera.
- `skipDuplicates` solo cuando omitir entradas ya existentes sea el comportamiento deseado y comprobable; no ocultes conflictos de negocio.
- Estado y outbox comparten transacción. No uses el cliente global accidentalmente dentro del callback transaccional ni incluyas llamadas remotas largas.
- Reintentar una transacción requiere que toda la unidad sea repetible; no reintentes solo la última sentencia de una secuencia parcialmente aplicada.

## Locks transaccionales

Estructura sugerida: un port de lock en dominio (p. ej. `domain/ports/services/order-lock.port.ts`) y su adapter Prisma en infraestructura (p. ej. `infrastructure/adapters/services/prisma-order-lock.service.ts`).

1. El port recibe el `TransactionContext` vigente. El adapter usa `pg_advisory_xact_lock` en esa misma transacción; abrir una conexión aparte no protege las operaciones de negocio, especialmente con pooler transaccional.
2. Un servicio de lock con `withLock` (p. ej. `PgAdvisoryLockService`) usa una conexión dedicada y `pg_try_advisory_xact_lock` para cron singleton; no sustituye un lock bloqueante de negocio.
3. Deriva la clave del lock con un hash estable (p. ej. FNV-1a a bigint) y un namespace. Un hash puede colisionar: el namespace evita reutilizar intencionalmente una clave, no garantiza ausencia matemática de colisiones.
4. Si se requieren varios recursos, resuelve el conjunto, aplica un orden total consistente (tipo de lock y luego id) y adquiere en ese orden. Revalida bajo lock las condiciones leídas antes de adquirirlo; define cómo estabilizar/reintentar si el conjunto puede cambiar.
5. Acota espera/duración y prueba contención, rollback y orden cruzado con DB real. Todas las rutas que escriban la misma invariante deben participar en el protocolo.

Raw SQL: usa tagged templates parametrizados; valores de usuario nunca se concatenan. Los nombres de tabla/columna dinámicos requieren una allowlist del código, no se parametrizan como valores.
