---
name: nestjs-troubleshooting
description: Guía de debugging y troubleshooting para problemas comunes en desarrollo. Prisma queries, DI errors, SOAP/PAC errors, migration conflicts y patrones de logging. Usar cuando algo falla en sesión de desarrollo.
---

# NestJS Troubleshooting

Debugging y troubleshooting para proyectos NestJS. Cubre Prisma, NestJS DI, tests y errores del stack completo.

## When to Use

- Error durante `pnpm start:dev` o `pnpm build`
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

### Top 5 Common Issues and Quick Fixes

1. **"Nest can't resolve dependencies of X"**
   — Falta agregar el provider al array `providers` del módulo, o falta importar el módulo que lo exporta.

   ```
   Check: ¿Está en providers[]? ¿Está en exports[] del módulo fuente? ¿Está en imports[] del módulo consumidor?
   ```

2. **Prisma P2002 Unique Constraint en save()**
   — El registro ya existe. Verificar si debe ser idempotente (usar `upsert`) o si hay un bug de duplicación.

   ```
   Check: ¿Se debió verificar existencia antes de crear? ¿Usar findFirst + create vs upsert?
   ```

3. **`Cannot read properties of undefined` en handler**
   — Dependencia circular o provider no inyectado. Si es circular, usar `forwardRef()`.

   ```
   Check: ¿Hay import mutuo entre módulos? ¿El token Symbol coincide exactamente con el exportado?
   ```

4. **Test falla con "Cannot find module '@/...'"**
   — Jest no tiene el `moduleNameMapper` configurado para los path aliases de tsconfig.

   ```
   Check: tsconfig.json paths: { "@/*": ["*"], "@shared/*": ["shared/*"] }
   Solución: Agregar moduleNameMapper equivalente en la config de Jest del proyecto.
   ```

5. **Guard no ejecuta / endpoint retorna 401 sin razón**
   — El orden de guards importa. `JwtAuthGuard` debe ir primero. Verificar que el módulo del guard esté importado.
   ```
   Order: JwtAuthGuard → OrganizationContextGuard → PermissionsGuard → OriginGuard
   ```

### Error Response Shape

`DomainExceptionsFilter` convierte todos los errores a este formato (vía `FastifyReply`):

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

### Log Levels in Use

```typescript
this.logger.error(...)   // Unhandled exceptions, infra failures
this.logger.warn(...)    // DomainError, HttpException caught
this.logger.log(...)     // DomainError errorCode context
this.logger.debug(...)   // Prisma INSERT/UPDATE queries, pool stats
this.logger.verbose(...) // Prisma query params
```
