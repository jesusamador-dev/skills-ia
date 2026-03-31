# NestJS Debugging

Stack: NestJS 11 + Fastify 5, SWC compiler, `@nestjs/cqrs`. Guards requeridos en todos los endpoints.

---

## Common DI Errors

### "Nest can't resolve dependencies of X (?)"

El `?` indica qué posición del constructor no pudo resolverse.

**Causas y checklist**:

1. **Provider no registrado en el módulo**

   ```typescript
   // infrastructure.module.ts — ¿está en providers[]?
   @Module({
     providers: [
       { provide: PRODUCT_MAPPING_REPOSITORY, useClass: PrismaProductMappingRepository },
     ],
     exports: [PRODUCT_MAPPING_REPOSITORY], // ¿está en exports[]?
   })
   ```

2. **Módulo fuente no importado en el módulo consumidor**

   ```typescript
   // application.module.ts — ¿importa InfrastructureModule?
   @Module({
     imports: [CqrsModule, InfrastructureModule], // InfrastructureModule debe estar aquí
     providers: [CreateMappingHandler],
   })
   ```

3. **Token Symbol incorrecto** — el `provide:` y el `@Inject()` deben referenciar el MISMO Symbol.

   ```typescript
   // Mal — importando Symbol de lugar diferente o creando uno nuevo
   export const PRODUCT_MAPPING_REPOSITORY = Symbol('PRODUCT_MAPPING_REPOSITORY'); // en el port

   // Bien — importar siempre del port
   import { PRODUCT_MAPPING_REPOSITORY } from '@/products/domain/ports/repositories/product-mapping.repository';

   @Inject(PRODUCT_MAPPING_REPOSITORY) // mismo Symbol, misma referencia
   private readonly repo: ProductMappingRepository
   ```

4. **Falta `@Inject(TOKEN)` para interfaces**

   ```typescript
   // Mal — NestJS no puede inferir el token para un interface/Symbol
   constructor(private readonly repo: ProductMappingRepository) {} // ERROR

   // Bien
   constructor(
     @Inject(PRODUCT_MAPPING_REPOSITORY)
     private readonly repo: ProductMappingRepository,
   ) {}
   ```

### "Cannot read properties of undefined (reading 'X')" en constructor o método

**Causa más común**: Dependencia circular — dos módulos se importan mutuamente.

**Detectar**:

```bash
# NestJS imprime el grafo de dependencias en el error al iniciar
# Buscar: "A circular dependency has been detected"
```

**Fix con `forwardRef()`**:

```typescript
// module-a.module.ts
@Module({
  imports: [forwardRef(() => ModuleBModule)],
})
export class ModuleAModule {}

// module-b.module.ts
@Module({
  imports: [forwardRef(() => ModuleAModule)],
})
export class ModuleBModule {}

// En el provider que tiene dependencia circular
constructor(
  @Inject(forwardRef(() => ServiceB))
  private readonly serviceB: ServiceB,
) {}
```

**Alternativa preferida**: Extraer la dependencia compartida a un módulo `Shared` o `Core` para romper el ciclo.

---

## Module Wiring Issues

### Provider registrado pero no encontrado

Checklist en orden:

```
1. ¿Está en providers[] del módulo que lo declara?
2. ¿Está en exports[] del módulo que lo declara?
3. ¿El módulo que lo declara está en imports[] del módulo consumidor?
4. ¿El token (Symbol/Class) es exactamente el mismo objeto en ambos lados?
5. ¿El módulo consumidor re-exporta el provider si otros módulos lo necesitan?
```

### DI Config Pattern del Proyecto

```typescript
// infrastructure/config/dependency.config.ts — patrón establecido
export const repositoryProviders: Provider[] = [
  {provide: PRODUCT_MAPPING_REPOSITORY, useClass: PrismaProductMappingRepository},
];

export const gatewayProviders: Provider[] = [
  {provide: AI_CLASSIFICATION_GATEWAY, useClass: GeminiClassificationGateway},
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

### Orden de Guards (OBLIGATORIO)

```typescript
@UseGuards(JwtAuthGuard, OrganizationContextGuard, PermissionsGuard, OriginGuard)
```

El orden importa: cada guard tiene acceso al contexto del anterior.

- `JwtAuthGuard` → valida JWT, attachea `user` al request
- `OrganizationContextGuard` → lee `organizationId` del JWT, lo attachea
- `PermissionsGuard` → lee scopes del user + decoradores `@RequirePermissions`
- `OriginGuard` → valida el origen del request

**Síntoma de orden incorrecto**: `OrganizationContextGuard` falla con "user undefined" si `JwtAuthGuard` no fue primero.

### Guard retorna 403 inesperado

```typescript
// Verificar que el scope en @RequirePermissions coincide con Scopes.*
@RequirePermissions({ scopes: [Scopes.PRODUCTS] }) // 'products:full-access'

// Verificar que el endpoint no está detrás de un scope equivocado
// Ver: src/shared/domain/constants/ para los valores exactos de Scopes
```

### Endpoint Público

```typescript
import { Public } from '@shared/presentation/decorators/public.decorator';

@Public()
@Get('health')
async healthCheck() { ... }
```

### Skip Organization Context (onboarding, setup inicial)

```typescript
import { SkipOrganizationContext } from '@shared/presentation/decorators/skip-organization-context.decorator';

@SkipOrganizationContext()
@Post('setup')
async setup() { ... }
```

---

## Fastify-Specific Gotchas

### Request y Response Types

```typescript
// CORRECTO — importar de fastify, no de express
import {FastifyRequest} from 'fastify/types/request';
import {FastifyReply} from 'fastify/types/reply';

// En filtros y interceptors
const request = httpContext.getRequest<FastifyRequest>();
const response = httpContext.getResponse<FastifyReply>();

// request.originalUrl puede ser undefined en Fastify — siempre usar fallback
const path = request.originalUrl || request.url;
```

### Body Parsing

Fastify parsea JSON automáticamente. Para `multipart/form-data` (subida de archivos):

```typescript
// Usar @fastify/multipart (ya instalado como dependencia)
// El módulo está configurado en el bootstrap de la aplicación
// En el controller, acceder via request nativo:
const data = await request.file(); // FastifyRequest con multipart
```

### Cookies

```typescript
// Fastify necesita @fastify/cookie registrado
// NO usar @Req() con métodos de Express para cookies
// Usar el plugin de NestJS para Fastify
```

### `@Body()` con Fastify

Si `@Body()` retorna `undefined`:

- Verificar que el `Content-Type: application/json` header está en el request
- Fastify es estricto con el content-type
- En tests con `supertest`, agregar `.set('Content-Type', 'application/json')`

---

## Debugging Tips

### Logger por Clase (patrón del proyecto)

```typescript
// SIEMPRE una instancia del Logger por clase, con el nombre de la clase
private readonly logger = new Logger(CreateMappingHandler.name);

// Niveles según severidad:
this.logger.error('Fallo crítico', error.stack);      // Infra failures
this.logger.warn('Situación inesperada pero manejada'); // DomainErrors
this.logger.log('Evento de negocio normal');            // Estado normal
this.logger.debug('Info detallada para dev');           // Solo en desarrollo
this.logger.verbose('Datos muy granulares');            // Params, payloads
```

### Verbose NestJS Startup

```bash
# Ver todo el proceso de bootstrap y resolución de módulos
DEBUG=* node dist/main.js

# O con ts-node en dev
DEBUG=* pnpm start:dev
```

### Node Debugger (inspector)

```bash
# Arrancar con inspector
node --inspect dist/main.js

# O en dev con ts-node
node --inspect -r ts-node/register -r tsconfig-paths/register src/main.ts
```

Luego conectar Chrome DevTools en `chrome://inspect` o VS Code debugger.

### SWC Compiler (nest-cli.json)

El proyecto usa SWC (`"builder": "swc"`) en lugar de `tsc`. SWC es más rápido pero:

- No ejecuta type-checking durante el build
- Para verificar tipos: `pnpm tsc --noEmit`
- Los errores de tipo no detienen el build SWC — pueden silenciarse si no se corre el type-check

```bash
# Type check manual sin compilar
pnpm tsc --noEmit

# Build completo con type check
pnpm build && pnpm tsc --noEmit
```

---

## CQRS Debugging

### Handler no registrado

```
Error: Command handler for "CreateMappingCommand" not found
```

**Fix**: El handler debe estar en `providers[]` del `ApplicationModule`, y `CqrsModule` debe estar en `imports[]`.

```typescript
// application.module.ts
@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [
    CreateMappingHandler,  // ¿Está aquí?
    // ...
  ],
})
```

### CommandBus/QueryBus no ejecuta

Si `commandBus.execute(...)` no llama al handler:

1. Verificar que el handler tiene el decorador correcto: `@CommandHandler(CreateMappingCommand)`
2. Verificar que el `Command` importado en el handler es la misma clase (no una copia)
3. Verificar que el módulo con el handler está importado en el módulo raíz

---

## DomainError no capturado correctamente

`DomainExceptionsFilter` está registrado globalmente. Si un `DomainError` llega como 500:

1. Verificar que la clase extiende correctamente `DomainError` de `@shared/domain/errors/base.error`
2. Verificar que `Object.setPrototypeOf(this, new.target.prototype)` está en el constructor base (ya está en `base.error.ts`)
3. Verificar que la clase no está siendo lanzada desde dentro de una promesa no-awaited

```typescript
// Mal — error perdido en promesa no awaited
someAsyncOp().then(() => {
  throw new MappingNotFoundError(id); // PERDIDO
});

// Bien
await someAsyncOp();
throw new MappingNotFoundError(id);
```
