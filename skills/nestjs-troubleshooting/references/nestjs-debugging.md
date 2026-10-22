# NestJS Debugging

Stack: NestJS 11 + Fastify 5, `@nestjs/cqrs`. El build usa el compilador por defecto de Nest (tsc), que sí verifica tipos.

---

## DI Errors (índice rápido)

- **"Nest can't resolve dependencies of X (?)"** — el `?` marca la posición del constructor sin resolver. Checklist: ¿provider en `providers[]`? ¿en `exports[]` del módulo fuente? ¿módulo fuente en `imports[]` del consumidor? ¿`@Inject(TOKEN)` presente y el Symbol importado del MISMO archivo (el port) en ambos lados?
- **Dependencia circular** ("A circular dependency has been detected") — trazar el ciclo y revisar ownership/ports entre contextos; extraer solo conceptos realmente compartidos. `forwardRef()` no corrige un ciclo de responsabilidades.

### DI Config Pattern (sugerido)

```typescript
// infrastructure/config/dependency.config.ts — patrón sugerido
export const repositoryProviders: Provider[] = [
  {provide: MY_ENTITY_REPOSITORY, useClass: PrismaMyEntityRepository},
];

export const gatewayProviders: Provider[] = [
  {provide: PAYMENT_GATEWAY, useClass: StripePaymentGateway},
];

export const allInfrastructureProviders: Provider[] = [...repositoryProviders, ...gatewayProviders];

// infrastructure.module.ts
@Module({
  providers: allInfrastructureProviders,
  exports: allInfrastructureProviders,
})
export class InfrastructureModule {}
```

Si un nuevo provider no es encontrado, verificar que fue agregado a `allInfrastructureProviders` Y a `exports`.

---

## Guard Issues

### Modelo de guards: GLOBALES vía APP_GUARD

Si el proyecto adopta este modelo, los guards no se declaran por controller sino una sola vez en el módulo raíz:

```typescript
// app.module.ts
providers: [
  {provide: APP_GUARD, useClass: JwtAuthGuard},
  {provide: APP_GUARD, useClass: PermissionsGuard},
  // ... los guards globales del proyecto, en orden
],
```

El comportamiento de auth y permisos por endpoint se controla con **decoradores**:

```typescript
@Public()                  // endpoint sin auth (health, webhooks públicos)
@Permissions('orders.write') // decorador de permisos del proyecto (nombre ilustrativo)
```

No uses `@UseGuards()` para reemplazar guards globales de auth o autorización. Se admite solo como complemento explícito (por ejemplo, rate limiting) cuando el guard sea DI-safe y esté correctamente registrado.

### 401/403 inesperado — checklist

1. ¿El contrato requiere autenticación y llegan credenciales válidas? No añadas `@Public()` para silenciar un 401; verifica que el endpoint deba ser público y preserve autenticación propia de webhook si aplica.
2. ¿El decorador de rol/permisos/tenant del endpoint coincide con el usuario del request?
3. ¿Hay un `@UseGuards()` local? Verificar que sea una excepción DI-safe y que no duplique un guard global.
4. El orden de los `APP_GUARD` en el módulo raíz importa (p. ej. auth primero, luego tenant si aplica, luego rol): si un guard depende de contexto de otro, el proveedor debe ir después.

---

## Fastify-Specific Gotchas

```typescript
// Importar tipos de fastify, no de express
import {FastifyRequest} from 'fastify/types/request';
import {FastifyReply} from 'fastify/types/reply';

// request.originalUrl puede ser undefined en Fastify — siempre usar fallback
const path = request.originalUrl || request.url;
```

- **Body `undefined`**: Fastify es estricto con `Content-Type: application/json` — en tests HTTP, setear el header explícitamente.
- **Multipart**: usar `@fastify/multipart` y `await request.file()` en el request nativo; no APIs de Express.

---

## CQRS Debugging

- **"Command handler for X not found"** → el handler debe estar en `providers[]` del módulo de aplicación con `CqrsModule` en `imports[]`, y ese módulo importado en el árbol raíz.
- **`commandBus.execute()` no llama al handler** → verificar `@CommandHandler(XxxCommand)` y que la clase Command importada en handler y caller es la misma (no una copia local).

---

## DomainError no capturado correctamente

`DomainExceptionsFilter` está registrado globalmente. Si un `DomainError` llega como 500:

1. Verificar que la clase extiende correctamente `DomainError` de `@shared/domain/errors/base.error`
2. Verificar que `Object.setPrototypeOf(this, new.target.prototype)` está en el constructor base (ya está en `base.error.ts`)
3. Verificar que la clase no está siendo lanzada desde dentro de una promesa no-awaited

```typescript
// Mal — error perdido en promesa no awaited
someAsyncOp().then(() => {
  throw new OrderNotFoundError(id); // PERDIDO
});

// Bien
await someAsyncOp();
throw new OrderNotFoundError(id);
```
