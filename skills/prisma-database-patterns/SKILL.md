---
name: prisma-database-patterns
description: Patrones de base de datos y Prisma para proyectos NestJS. Schema design, migraciones, query optimization, soft deletes y multi-tenancy filters. Usar cuando se trabaje con schema.prisma, migraciones, queries complejos o performance de DB.
---

# Prisma Database Patterns

Patrones de Prisma 7 + PostgreSQL para proyectos NestJS.

## When to Use

- Modificar `schema.prisma` (agregar modelos, campos, relaciones)
- Crear o ejecutar migraciones
- Optimizar queries lentos o N+1
- Implementar repository adapters
- Trabajar con soft deletes, multi-tenancy filters, o paginación

## Quick Reference

### Commands

```bash
task schema:focus -- <module>              # SIEMPRE antes de tocar schema
task db:migrate -- --name <name>           # Crear migración
task db:generate                           # Regenerar Prisma Client
task db:push                               # Push sin migración (dev rápido)
task db:studio                             # GUI de Prisma
task db:reset                              # Reset completo (borra datos)
```

### Schema Location

```
src/shared/infrastructure/database/prisma/schema.prisma
```

### Key Rules

- `@map("snake_case")` en todos los campos (TypeScript camelCase → DB snake_case)
- `@@map("plural_snake_case")` en el modelo
- `id` siempre UUID con `@default(uuid())`
- `createdAt` + `updatedAt` en todos los modelos
- `deletedAt` nullable para soft deletes
- `organizationId` en todos los modelos multi-tenant
- Indexes en `organizationId` y combinaciones frecuentes
- **SIEMPRE** filtrar por `organizationId` + `deletedAt: null` en queries
- **NUNCA** `findMany` sin `take` limit
- **NUNCA** loops con DB calls individuales → usar `where: { id: { in: ids } }`

## Deep Dive (References)

| Topic                                                                       | File                               |
| --------------------------------------------------------------------------- | ---------------------------------- |
| Soft deletes, multi-tenancy, pagination, N+1, batch ops, repository adapter | `references/query-patterns.md`     |
| Migration safety, schema conventions, migration workflow, rename columns    | `references/migration-patterns.md` |
