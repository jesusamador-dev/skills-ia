---
name: nestjs-clean-architecture
description: Patrones de Clean Architecture de 4 capas, DDD, CQRS, Ports & Adapters, módulos NestJS y wiring de dependencias. Usar cuando se crean módulos, entidades, value objects, commands, queries, repos o gateways.
---

# NestJS Clean Architecture Patterns

Patrones de Clean Architecture + DDD + CQRS para proyectos NestJS.

## When to Use

- Crear un nuevo módulo con la estructura de 4 capas
- Agregar entidades, value objects o aggregates al dominio
- Crear commands o queries CQRS
- Implementar repository ports y sus adapters Prisma
- Crear gateways y sus adapters
- Wiring de DI (dependency injection) con Symbol tokens
- Agregar endpoints REST con controllers

## Reference Guide

| Topic                     | Reference                             | Load When                                  |
| ------------------------- | ------------------------------------- | ------------------------------------------ |
| Estructura de módulos     | `references/module-structure.md`      | Creando un módulo nuevo o agregando capas  |
| Entidades y Value Objects | `references/domain-patterns.md`       | Creando entidades, VOs, errores de dominio |
| CQRS Commands & Queries   | `references/cqrs-patterns.md`         | Creando commands, queries y sus handlers   |
| Controllers y DTOs        | `references/presentation-patterns.md` | Creando endpoints, DTOs, mappers           |
| DI y Module Wiring        | `references/di-wiring.md`             | Configurando inyección de dependencias     |

## Quick Reference

### Directory Structure

```
src/{feature}/
├── domain/
│   ├── entities/           # {entity}.entity.ts
│   ├── value-objects/      # {name}.value-object.ts
│   ├── errors/             # {domain}.errors.ts
│   ├── ports/
│   │   ├── repositories/   # {entity}.repository.ts (interface + Symbol)
│   │   └── gateways/       # {name}.gateway.ts (interface + Symbol)
│   └── services/           # {name}.service.ts
├── application/
│   ├── commands/{action}/  # {action}.command.ts + {action}.handler.ts
│   ├── queries/{query}/    # {query}.query.ts + {query}.handler.ts
│   └── application.module.ts
├── infrastructure/
│   ├── adapters/
│   │   ├── repositories/prisma/
│   │   └── gateways/
│   ├── config/dependency.config.ts
│   └── infrastructure.module.ts
├── presentation/
│   ├── dtos/request/ + response/
│   ├── rest/controllers/
│   └── presentation.module.ts
└── {feature}.module.ts
```

### Key Reference Files

| Artifact        | Template File                                                                                   |
| --------------- | ----------------------------------------------------------------------------------------------- |
| Entity          | `src/products/domain/entities/product-mapping.entity.ts`                                        |
| Value Object    | `src/products/domain/value-objects/mapping-confidence.value-object.ts`                          |
| Domain Error    | `src/products/domain/errors/classification.errors.ts`                                           |
| Repository Port | `src/products/domain/ports/repositories/product-mapping.repository.ts`                          |
| Prisma Repo     | `src/products/infrastructure/adapters/repositories/prisma/prisma-product-mapping.repository.ts` |
| Command         | `src/products/application/commands/create-mapping/`                                             |
| Query           | `src/products/application/queries/get-mapping-by-id/`                                           |
| Controller      | `src/products/presentation/rest/controllers/product-mappings.controller.ts`                     |
| Request DTO     | `src/products/presentation/dtos/request/create-mapping.dto.ts`                                  |
| Response DTO    | `src/products/presentation/dtos/response/product-mapping.dto.ts`                                |
| DI Config       | `src/products/infrastructure/config/dependency.config.ts`                                       |
| Module Root     | `src/products/products.module.ts`                                                               |
| Prisma Schema   | `src/shared/infrastructure/database/prisma/schema.prisma`                                       |

### Rules

1. Domain NEVER imports from NestJS, Prisma, or infrastructure
2. Symbol tokens for DI of interfaces, class references for concrete services
3. Entities: private constructor + static factory (`create`, `fromPrimitives`)
4. Value objects: immutable, validation in factory method
5. Repos accept/return domain entities, never Prisma types
6. Controllers use CommandBus/QueryBus only
7. All endpoints: `@UseGuards(JwtAuthGuard, OrganizationContextGuard, PermissionsGuard, OriginGuard)`
8. Swagger on everything: `@ApiTags`, `@ApiBearerAuth`, `@ApiOperation`, `@ApiResponse`
9. Path aliases always: `@/module/...`, `@/shared/...`
10. Logger per class: `new Logger(ClassName.name)`
