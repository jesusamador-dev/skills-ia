# Architecture Review Checklist

## Layer Dependencies (CRITICAL)

```
ALLOWED:
  Presentation → Application → Domain
  Infrastructure → Domain

FORBIDDEN:
  Domain → Application ✗
  Domain → Infrastructure ✗
  Domain → Presentation ✗
  Application → Presentation ✗
  Application → Infrastructure ✗ (except via ports)
  Controller → Repository ✗ (must use CommandBus/QueryBus)
```

### What to Check

- [ ] **Domain layer zero framework imports**
  - No `@nestjs/common`, `@nestjs/cqrs`, `@prisma/client`
  - Only `@/shared/domain/*` imports allowed
  - Exception: `HttpStatus` from `@nestjs/common` in domain errors is OK

- [ ] **Controllers only use buses**
  - Constructor: `CommandBus` and `QueryBus` only
  - No `@Inject(REPOSITORY)` in controllers
  - No domain service injection in controllers

- [ ] **Infrastructure implements ports**
  - Every repo implements a domain port interface
  - Every gateway implements a domain port interface
  - `@Injectable()` on all implementations

## DDD Patterns (CRITICAL)

- [ ] **Entities**
  - Private constructor
  - Static factory methods: `create()`, `fromPrimitives()`
  - No public setters — use command methods
  - `toPrimitives()` for serialization
  - Business logic in entity, not in handlers

- [ ] **Value Objects**
  - Private constructor
  - Static factory with validation
  - Immutable (base class freezes props)
  - Compared by value, not identity

- [ ] **Repository Ports**
  - Interface + Symbol in same file
  - Methods accept/return domain entities
  - No Prisma types in interface

- [ ] **Domain Errors**
  - Extend `DomainError`
  - Static factory methods
  - Include error `code`

## NestJS Patterns (WARNING)

- [ ] **Module Wiring**
  - DI config in `infrastructure/config/dependency.config.ts`
  - All providers in arrays: `repositoryProviders`, `gatewayProviders`
  - InfrastructureModule exports all providers
  - CommandsModule imports CqrsModule + InfrastructureModule

- [ ] **Guards on Endpoints**
  - Class-level: `@UseGuards(JwtAuthGuard, TenantContextGuard, PermissionsGuard)` (o los guards equivalentes del proyecto)
  - Method-level: decorador de permisos/roles propio del proyecto (p. ej. `@Permissions(...)`)

- [ ] **Swagger Documentation**
  - `@ApiTags()` on controller
  - `@ApiBearerAuth()` on controller
  - `@ApiOperation()` on every method
  - `@ApiResponse()` with type on every method
  - `@ApiHeader({ name: 'x-tenant-id' })` where needed

- [ ] **Imports**
  - Path aliases: `@/module/...`
  - No deep relative imports beyond `../`
  - No unused imports
  - No circular dependencies

## Code Quality (INFO)

- [ ] **Logger**: `private readonly logger = new Logger(ClassName.name)`
- [ ] **Naming**: Files and classes follow conventions
- [ ] **No `any`**: Use proper types or `unknown` with type guards
- [ ] **Template literals**: Non-string values use `.toString()`
- [ ] **Error handling**: Domain errors, not generic `Error` or `HttpException`
