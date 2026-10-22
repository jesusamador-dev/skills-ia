---
name: nestjs-clean-architecture
description: Diseño, implementación, refactor y revisión de código NestJS con Clean Architecture, DDD y CQRS. Aplicar automáticamente al cambiar src/ o contratos de módulos, endpoints, dominio, ports y DI.
---

# NestJS Clean Architecture Patterns

Patrones de Clean Architecture + DDD + CQRS para proyectos NestJS.

Aplicación automática conforme a las instrucciones del proyecto (`AGENTS.md`/`CLAUDE.md`). Lee solo las referencias del área afectada y contrasta las firmas/configuración con el código vigente; los ejemplos no autorizan operaciones externas.

## When to Use

- Crear un nuevo módulo con la estructura de 4 capas
- Agregar entidades, value objects o aggregates al dominio
- Crear commands o queries CQRS
- Implementar repository ports y sus adapters Prisma
- Crear gateways y sus adapters
- Wiring de DI (dependency injection) con Symbol tokens
- Agregar endpoints REST con controllers
- Revisar código (arquitectura, seguridad, rendimiento)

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
│   ├── dtos/               # Result/View interfaces
│   └── application.module.ts
├── infrastructure/
│   ├── adapters/
│   │   ├── repositories/prisma/
│   │   └── gateways/
│   ├── config/dependency.config.ts
│   └── infrastructure.module.ts
├── presentation/
│   ├── dtos/request/ + response/
│   ├── controllers/
│   └── presentation.module.ts
└── {feature}.module.ts
```

### Suggested File Locations

Estructura sugerida (p. ej.); adáptala a las convenciones del proyecto.

| Artifact        | Example Path                                                                                |
| --------------- | ------------------------------------------------------------------------------------------ |
| Entity          | `src/{module}/domain/entities/product.entity.ts`                                           |
| Value Object    | `src/{module}/domain/value-objects/price.value-object.ts`                         |
| Domain Error    | `src/{module}/domain/errors/domain.errors.ts`                                                |
| Repository Port | `src/{module}/domain/ports/repositories/product.repository.ts`                             |
| Prisma Repo     | `src/{module}/infrastructure/adapters/repositories/prisma/prisma-product.repository.ts`    |
| Command         | `src/{module}/application/commands/create-product/`                                           |
| Query           | `src/{module}/application/queries/get-product-by-id/`                                        |
| Controller      | `src/{module}/presentation/controllers/product.controller.ts`                              |
| Request DTO     | `src/{module}/presentation/dtos/request/create-product.dto.ts`                               |
| Response DTO    | `src/{module}/presentation/dtos/response/product.dto.ts`                                   |
| DI Config       | `src/{module}/infrastructure/config/dependency.config.ts`                                    |
| Module Root     | `src/{module}/products.module.ts`                                                            |
| Prisma Schema   | `prisma/schema/*.prisma` (un archivo por bounded context, si el proyecto usa schema multi-archivo) |

### Rules

Reglas base que aplican siempre: domain sin imports de framework/infra, Symbol tokens para DI de ports, entidades con constructor privado + factories, VOs inmutables, repos con entidades de dominio, controllers solo CommandBus/QueryBus y logger per class. Los DTOs validan el contrato HTTP; las entidades y VOs validan sus invariantes de negocio. Los `references/` de esta skill son la profundidad de esas reglas con ejemplos de código.

Comprueba además transacciones/concurrencia, datos sensibles y ausencia de efectos después de rechazos. No propagues deuda existente por imitación; señala la excepción sin ampliar el cambio a una refactorización global.

Reglas recomendadas (adáptalas a tu proyecto):

1. **Auth y tenant son globales, no por controller.** Se registran como `APP_GUARD` en `AppModule`. El comportamiento por endpoint se controla con decoradores de metadata para las excepciones (p. ej. `@Public()` para endpoints sin auth, un decorador de scope de tenant o un decorador de permisos propios del proyecto). Un guard local solo se admite como complemento explícito y DI-safe — por ejemplo, rate limiting específico — nunca para reemplazar auth o tenant global.
2. **Swagger en todo endpoint**: `@ApiTags`, `@ApiOperation` y respuestas relevantes. Declara el esquema de seguridad que corresponda: `@ApiBearerAuth()` solo para JWT; documenta API key o webhook cuando aplique; los endpoints públicos no deben anunciar bearer auth.
3. **Path params cuyo contrato sea UUID usan `ParseUUIDPipe`**; otros identificadores llevan validación acorde a su formato. No fuerces UUID a slugs o ids externos.
4. **Sin carpetas cajón-de-sastre (`utils/`, `helpers/`, `common/`, `misc/`).** Cada unidad de código vive en una capa concreta con significado: value object, domain service, policy, port o adapter. Una función pura "sin hogar" casi siempre es un concepto de dominio sin modelar — modélalo (ej. la conversión de zona horaria es un value object `TimeZone`, no un `timezone.util`; una regla de formato es comportamiento de un VO, no un `format.helper`). El código transversal genuinamente de infraestructura vive como servicio/adapter de infraestructura con nombre propio, nunca en un balde `utils`.

## Code Review

### Severidad y reporte

Usa una escala de severidad: P0 (emergencia crítica), P1 (alto impacto, corregir antes de integrar), P2 (defecto normal), P3 (menor). Clasifica por impacto demostrado, no por preferencia o categoría arquitectónica. Cada hallazgo incluye `ruta:línea`, escenario reproducible, efecto y corrección acotada. Distingue evidencia, hipótesis y checks no ejecutados; no inventes hallazgos para llenar categorías.

### Top Checks

1. **Domain imports** — ¿domain/ importa de `@nestjs/*`, `@prisma/client` o infrastructure?
2. **Tenant isolation** — ¿Reads y writes de recursos tenant-scoped incluyen contexto autorizado, incluidas relaciones/bulk/raw SQL? ¿Los recursos globales tienen contrato explícito?
3. **N+1 queries** — ¿Hay llamadas a DB dentro de loops?
4. **Auth por decoradores** — ¿Un guard local reemplaza auth/tenant global o es un complemento explícito y DI-safe? ¿Algún endpoint está marcado `@Public()` por accidente o sin el decorador de scope de tenant/permisos donde aplica?
5. **Symbol DI** — ¿Las interfaces se inyectan vía Symbol tokens?
6. **Cajón de sastre** — ¿Hay carpetas/archivos `utils/`, `helpers/`, `common/`, `misc/`? Cada helper debe estar modelado en una capa concreta (VO, domain service, policy, adapter), no en un balde genérico.
