# Migration Patterns

Patrones de migraciones Prisma para proyectos NestJS.

## Migration Safety Rules

1. **SIEMPRE** `task schema:focus -- <module>` antes de tocar schema
2. Nombres descriptivos: `add-confirmation-to-invoice`, `create-payments-table`
3. Nuevos campos required → agregar `@default()` o hacer nullable primero
4. Nunca `DROP COLUMN` sin verificar que no hay datos dependientes
5. Para rename: crear nuevo → migrar datos → eliminar viejo (en 2-3 migraciones)

## Schema Conventions

```prisma
model ProductMapping {
  id               String    @id @default(uuid())
  organizationId   String    @map("organization_id")
  productName      String    @map("product_name") @db.VarChar(500)
  status           String    @default("pending") @db.VarChar(20)
  createdAt        DateTime  @default(now()) @map("created_at")
  updatedAt        DateTime  @updatedAt @map("updated_at")
  deletedAt        DateTime? @map("deleted_at")

  // Relations
  organization     Organization @relation(fields: [organizationId], references: [id])

  // Indexes
  @@index([organizationId])
  @@index([organizationId, status])
  @@map("product_mappings")
}
```

**Reglas**:

- `@map("snake_case")` en todos los campos (TypeScript camelCase → DB snake_case)
- `@@map("plural_snake_case")` en el modelo
- `id` siempre UUID con `@default(uuid())`
- `createdAt` + `updatedAt` en todos los modelos
- `deletedAt` nullable para soft deletes
- `organizationId` en todos los modelos multi-tenant
- Indexes en `organizationId` y combinaciones frecuentes

## Migration Commands

```bash
task schema:focus -- <module>              # SIEMPRE antes de tocar schema
task db:migrate -- --name <name>           # Crear migración
task db:generate                           # Regenerar Prisma Client
task db:push                               # Push sin migración (dev rápido)
task db:reset                              # Reset completo (borra datos)
```

## Migration Workflow

```bash
# 1. Focus en el módulo
task schema:focus -- invoices

# 2. Modificar schema.prisma

# 3. Crear migración
task db:migrate -- --name add-confirmation-to-invoice

# 4. Regenerar client
task db:generate

# 5. Actualizar repository adapters (fromPrimitives/toPrimitives)

# 6. Correr tests
task test:file -- invoices
```

## Rename Column (Multi-Step)

Renombrar columnas requiere 2-3 migraciones para no perder datos:

```
Migration 1: Agregar nuevo campo + copiar datos
Migration 2: Eliminar campo viejo
```

## Adding Required Fields to Existing Tables

```prisma
// Opción A: nullable primero, luego required
confirmationDate  DateTime? @map("confirmation_date")
// → Migración para llenar datos
// → Segunda migración para hacer required

// Opción B: default value
status  String @default("pending") @map("status")
```
