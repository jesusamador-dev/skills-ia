# Prisma Debugging

Stack: Prisma 7 + `@prisma/adapter-pg` + `pg` Pool. Schema: `src/shared/infrastructure/database/prisma/schema.prisma`.

---

## Enable Query Logging

`PrismaService` ya está configurado con `log: [{emit: 'event', level: 'query'}]`. Por defecto solo loguea INSERT/UPDATE. Para ver ALL queries durante debugging, modificar temporalmente:

```typescript
// src/shared/infrastructure/database/prisma/prisma.service.ts
// Dentro de onModuleInit(), reemplazar el $on('query') existente:
this.$on('query', event => {
  this.logger.debug(`[SQL] ${event.query}`);
  this.logger.debug(`[Duration] ${event.duration.toString()}ms`);
  this.logger.verbose(`[Params] ${event.params}`);
});
```

Para activar desde env sin modificar código, el `PrismaClient` ya usa `emit: 'event'` — los eventos existen, solo el handler decide qué logear.

**NUNCA dejar verbose query logging en producción** — expone datos sensibles en params.

---

## Debug N+1 Queries

### Detectar

Síntoma: La misma query se repite N veces en logs con distintos IDs.

```typescript
// Anti-patrón — genera N+1
const mappings = await this.prisma.productMapping.findMany({where: {organizationId}});
for (const m of mappings) {
  const org = await this.prisma.organization.findUnique({where: {id: m.organizationId}}); // N queries!
}

// Correcto — una sola query con JOIN
const mappings = await this.prisma.productMapping.findMany({
  where: {organizationId},
  include: {organization: true},
});
```

### Patron con `select` vs `include`

- `include` trae todas las columnas de la relación (puede ser costoso).
- `select` explícito es más eficiente cuando solo se necesitan algunos campos.

```typescript
// Más eficiente para listas paginadas
const mappings = await this.prisma.productMapping.findMany({
  where: {organizationId},
  select: {
    id: true,
    productName: true,
    satProductCode: true,
    status: true,
    organization: {select: {name: true, rfc: true}},
  },
});
```

---

## Common Prisma Errors

### P2002 — Unique Constraint Violation

```
PrismaClientKnownRequestError: Unique constraint failed on the fields: (`field`)
```

**Causas**: Intentar crear un registro con valor duplicado en campo único.

**Fix en repositorio**:

```typescript
// Verificar antes de crear
const existing = await this.prisma.productMapping.findFirst({
  where: {organizationId, externalId: primitives.externalId},
});
if (existing) throw new MappingAlreadyExistsError(primitives.externalId);

// O usar upsert si la semántica lo permite
await this.prisma.productMapping.upsert({
  where: {organizationId_externalId: {organizationId, externalId}},
  create: {...primitives},
  update: {...updatedFields},
});
```

### P2025 — Record Not Found (update/delete)

```
PrismaClientKnownRequestError: An operation failed because it depends on one or more records that were required but not found.
```

**Causas**: `update()` o `delete()` sobre un registro que no existe.

**Fix**:

```typescript
// Usar findFirst primero, luego update — permite lanzar DomainError apropiado
const record = await this.prisma.productMapping.findFirst({where: {id, organizationId}});
if (!record) throw new MappingNotFoundError(id);
await this.prisma.productMapping.update({where: {id}, data: {...primitives}});

// O usar try/catch si el dominio lo acepta
try {
  await this.prisma.productMapping.update({where: {id}, data: {}});
} catch (error) {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
    throw new MappingNotFoundError(id);
  }
  throw error;
}
```

### P2003 — Foreign Key Constraint

```
PrismaClientKnownRequestError: Foreign key constraint failed on the field: `field`
```

**Causas**: Referencia a un registro que no existe (ej. `organizationId` inexistente).

**Fix**: Validar existencia del registro padre antes de crear el hijo. En handlers de comando, esto normalmente se hace en la query del aggregate padre.

### P2014 — Relation Violation

```
PrismaClientKnownRequestError: The change you are trying to make would violate the required relation between models.
```

**Causas**: Intentar desconectar una relación requerida, o violar una constraint de cascade.

**Fix**: Revisar schema.prisma para la relación en cuestión. Asegurarse de que el orden de operaciones en `$transaction` respete las constraints.

---

## Migration Conflicts

### Detectar Drift

```bash
# Compara el schema.prisma con el estado real de la DB
pnpm prisma migrate diff \
  --from-schema-datamodel src/shared/infrastructure/database/prisma/schema.prisma \
  --to-schema-datasource src/shared/infrastructure/database/prisma/schema.prisma
```

```bash
# O pull el estado actual de la DB para ver diferencias
pnpm prisma db pull --schema src/shared/infrastructure/database/prisma/schema.prisma
```

### Resolver Migration Fallida

Si una migración falló a medio camino y la DB quedó en estado inconsistente:

```bash
# Marcar la migración como aplicada (si se aplicó manualmente)
pnpm prisma migrate resolve --applied 20240101000000_nombre_migracion

# Marcar como rolled back (si se revirtió manualmente)
pnpm prisma migrate resolve --rolled-back 20240101000000_nombre_migracion
```

### Crear Migration desde Cambio de Schema

```bash
pnpm prisma migrate dev --name descripcion_del_cambio \
  --schema src/shared/infrastructure/database/prisma/schema.prisma
```

### Forzar Reset en Dev (PELIGROSO — borra datos)

```bash
pnpm prisma migrate reset --schema src/shared/infrastructure/database/prisma/schema.prisma
```

---

## Raw Query Debugging

Para queries muy específicas o debugging de stored procedures:

```typescript
// Query raw con tipado
const results = await this.prisma.$queryRaw<Array<{id: string; count: bigint}>>`
  SELECT id, COUNT(*) as count
  FROM product_mappings
  WHERE organization_id = ${organizationId}
  GROUP BY id
`;

// Execute raw (INSERT/UPDATE/DELETE sin retorno)
const affected = await this.prisma.$executeRaw`
  UPDATE product_mappings
  SET status = 'PENDING'
  WHERE updated_at < NOW() - INTERVAL '24 hours'
`;
```

**IMPORTANTE**: Usar template literals de Prisma (`$queryRaw\`...\``) — no concatenación de strings — para evitar SQL injection.

---

## Connection Pool Issues

### Síntomas

- `Error: timeout exceeded when trying to connect` (Pool `connectionTimeoutMillis: 5000ms`)
- `Error acquiring connection` en logs del pool
- `Pool stats: 45/50 active, 0 idle, 12 waiting` en logs de `PrismaService`

### Config Actual (PrismaService)

```typescript
const POOL_CONFIG = {
  max: parseInt(process.env.DB_POOL_MAX ?? '50', 10), // max conexiones
  min: parseInt(process.env.DB_POOL_MIN ?? '10', 10), // min conexiones idle
  idleTimeoutMillis: 30000, // cierra conexiones idle después de 30s
  connectionTimeoutMillis: 5000, // falla si no puede adquirir en 5s
};
```

El pool emite un `warn` automático cuando está al 80% de capacidad (`active/total > 0.8`).

### Debugging

```bash
# Ver estado del pool en logs (ocurre cada 100 adquisiciones)
# Buscar en logs: "Pool stats:"
# Buscar en logs: "Connection pool near exhaustion"
```

### Fixes Comunes

| Síntoma                         | Causa                                     | Fix                                              |
| ------------------------------- | ----------------------------------------- | ------------------------------------------------ |
| Pool exhaustion bajo carga      | Queries lentos mantienen conexión abierta | Optimizar queries, agregar índices               |
| Pool exhaustion en tests        | Tests no hacen cleanup                    | `afterAll(() => prisma.$disconnect())`           |
| Timeout en transacciones largas | `$transaction` sin timeout                | `prisma.$transaction([...], { timeout: 10000 })` |
| Muchas conexiones idle          | `DB_POOL_MIN` muy alto                    | Reducir `DB_POOL_MIN` en env                     |

### Transacciones con Timeout Explícito

```typescript
// Para operaciones multi-step que pueden ser lentas
await this.prisma.$transaction(
  async (tx) => {
    await tx.productMapping.update({ ... });
    await tx.auditLog.create({ ... });
  },
  {
    timeout: 10000,       // 10 segundos máximo
    maxWait: 5000,        // esperar máximo 5s para adquirir conexión
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable, // si es necesario
  }
);
```
