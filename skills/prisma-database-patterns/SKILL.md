---
name: prisma-database-patterns
description: Diseñar, implementar y revisar schemas, migraciones y adapters Prisma/PostgreSQL; queries, aislamiento de tenant, transacciones y concurrencia. Aplicar automáticamente ante cambios de persistencia.
---

# Prisma Database Patterns

Patrones de Prisma 7 + PostgreSQL para proyectos NestJS.

Aplicación automática conforme a las instrucciones del proyecto (`AGENTS.md`/`CLAUDE.md`). Lee solo las referencias del área afectada y contrasta las firmas/configuración con el código vigente; los ejemplos no autorizan operaciones externas.

## When to Use

- Modificar el schema de Prisma (agregar modelos, campos, relaciones)
- Crear o ejecutar migraciones
- Optimizar queries lentos o N+1
- Implementar repository adapters
- Trabajar con soft deletes, multi-tenancy filters, o paginación

## Quick Reference

### Commands

Para migraciones, regenerar el client, studio o reset, usa los comandos definidos por el proyecto (scripts de `package.json`, Taskfile…). Los estándar de Prisma son `prisma migrate dev --create-only`, `prisma generate`, `prisma studio` y `prisma migrate reset`; no invoques `prisma` directo si el proyecto define wrappers.

### Schema Location

Si el proyecto usa schema multi-archivo: una carpeta `schema/` con un `.prisma` por bounded context (la ruta exacta la define la config de Prisma del proyecto, ej. `prisma.config.ts`; p. ej. `prisma/schema/`). Antes de modificar, lee solo el `.prisma` del bounded context relevante — no cargues todos los archivos.

### Key Rules

- Lee `prisma.config.ts`, el schema afectado y sus relaciones antes de editar. Conserva convenciones reales de nombres, identidad y timestamps; no todos los modelos tienen tenant ni soft delete.
- Define el scope del modelo y aplícalo en reads **y writes**, relaciones, bulk y SQL. Para soft deletes, filtra `deletedAt: null` solo donde el contrato/modelo lo requiere.
- Acota listados y relaciones con paginación/batches; evita N+1 y filtros externos que sobrescriban scope.
- Constraints y escrituras condicionales protegen invariantes concurrentes; prechecks no reemplazan esas garantías.
- Comparte contexto transaccional para estado y outbox; prueba atomicidad/locks con PostgreSQL real cuando cambien.
- Revisa SQL antes de aplicar. Distingue migración local `migrate dev` de deploy; cambios incompatibles requieren compatibilidad, backfill y recuperación concreta.

## Deep Dive (References)

| Topic                                                                       | File                               |
| --------------------------------------------------------------------------- | ---------------------------------- |
| Soft deletes, multi-tenancy, pagination, N+1, batch ops, repository adapter | `references/query-patterns.md`     |
| Locks transaccionales bloqueantes con orden determinista (multi-entidad)    | `references/query-patterns.md`     |
| Migration safety, schema conventions, migration workflow, rename columns    | `references/migration-patterns.md` |
