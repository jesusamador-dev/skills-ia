---
name: nestjs-troubleshooting
description: Diagnosticar y corregir fallos de NestJS, Prisma, Jest/Cucumber, DI, guards y build con reproducción y evidencia. Aplicar automáticamente al investigar un error o una verificación fallida.
---

# NestJS Troubleshooting

Debugging y troubleshooting para proyectos NestJS. Cubre Prisma, NestJS DI, tests y errores del stack completo.

Aplicación automática conforme a las instrucciones del proyecto (`AGENTS.md`/`CLAUDE.md`, si existen). Lee solo las referencias del área afectada y contrasta las firmas/configuración con el código vigente; los ejemplos no autorizan operaciones externas.

## When to Use

- Error durante `start:dev` o build
- Test fallando (Jest unit, BDD Cucumber)
- Error de DI: "Nest can't resolve dependencies"
- Query Prisma lenta, N+1 sospechado, P2xxx error
- Guard o interceptor que no ejecuta como se espera
- Migration conflict o schema drift
- `DomainError` que no es capturado correctamente

## Reference Guide

| Topic             | Reference                         | Load When                                                     |
| ----------------- | --------------------------------- | ------------------------------------------------------------- |
| Prisma debugging  | `references/prisma-debugging.md`  | Errores P2xxx, queries lentos, migrations, pool exhaustion    |
| NestJS debugging  | `references/nestjs-debugging.md`  | DI errors, guard issues, Fastify gotchas, módulo mal cableado |
| Testing debugging | `references/testing-debugging.md` | Jest failures, BDD/Cucumber issues, mocks que no funcionan    |

## Quick Reference

### Índice de errores comunes (una línea; detalle en references)

- **"Nest can't resolve dependencies"** → checklist providers/exports/imports + Symbol token (`references/nestjs-debugging.md`)
- **Prisma P2xxx** (P2002 unique, P2025 not found, P2003 FK) → `references/prisma-debugging.md`
- **"Cannot find module '@/...'" en Jest** → `moduleNameMapper` espejo de los paths de tsconfig (`references/testing-debugging.md`)
- **Guard retorna 401/403 inesperado** → si auth/permisos se registran como GLOBALES vía `APP_GUARD`, el comportamiento por endpoint se controla con decoradores (`@Public()` y los decoradores de auth/permisos del proyecto). Revisa primero esos decoradores y que un guard local no esté reemplazando el flujo global. Un guard local DI-safe puede existir como complemento, por ejemplo para rate limiting.

### Error Response Shape

Un exception filter global (p. ej. `DomainExceptionsFilter`) puede convertir todos los errores a un formato como este (ejemplo ilustrativo; vía `FastifyReply`):

```json
{
  "requestId": "uuid",
  "error": {
    "message": "...",
    "code": "DOMAIN_ERROR_CODE",
    "status": 404
  },
  "timestamp": "ISO-8601",
  "path": "/v1/...",
  "method": "GET"
}
```

`DomainError` → usa `exception.httpStatus` y `exception.code`.
`HttpException` → usa `exception.getStatus()` y `exception.constructor.name`.
Cualquier otro → 500, código `INTERNAL_SERVER_ERROR`, sin detalles al cliente.

### Secuencia de diagnóstico

Reproduce el fallo con el comando más acotado, conserva el error y formula una hipótesis comprobable. Inspecciona la capa/configuración implicada, aplica la corrección mínima y repite la reproducción con regresión si cambia comportamiento. No desactives guards, assertions, tipos o constraints para obtener un check verde.

Logs estructurados con operación, correlación, duración y código seguro; no tokens, payloads completos ni parámetros SQL. Distingue fallos previos del cambio y reporta checks no ejecutados y su causa.
