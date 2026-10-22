# Dependency Injection & Module Wiring Reference

## DI Config

Centralized in `infrastructure/config/dependency.config.ts`:

```typescript
import {Provider} from '@nestjs/common';
import {PRODUCT_REPOSITORY} from '@/products/domain/ports/repositories/product.repository';
import {CATEGORY_REPOSITORY} from '@/products/domain/ports/repositories/category.repository';
import {PAYMENT_GATEWAY} from '@/products/domain/ports/gateways/payment.gateway';
import {PrismaProductRepository} from '../adapters/repositories/prisma/prisma-product.repository';
import {PrismaCategoryRepository} from '../adapters/repositories/prisma/prisma-category.repository';
import {StripePaymentGateway} from '../adapters/gateways/stripe-payment.gateway';

export const repositoryProviders: Provider[] = [
  {provide: PRODUCT_REPOSITORY, useClass: PrismaProductRepository},
  {provide: CATEGORY_REPOSITORY, useClass: PrismaCategoryRepository},
];

export const gatewayProviders: Provider[] = [
  {provide: PAYMENT_GATEWAY, useClass: StripePaymentGateway},
];

export const allInfrastructureProviders: Provider[] = [...repositoryProviders, ...gatewayProviders];
```

## Infrastructure Module

```typescript
import {Module} from '@nestjs/common';
import {SharedModule} from '@/shared/shared.module';
import {allInfrastructureProviders} from './config/dependency.config';

@Module({
  imports: [SharedModule],
  providers: [...allInfrastructureProviders],
  exports: [...allInfrastructureProviders],
})
export class InfrastructureModule {}
```

## Application Module

```typescript
import {Module} from '@nestjs/common';
import {CommandsModule} from './commands/commands.module';
import {QueriesModule} from './queries/queries.module';

@Module({
  imports: [CommandsModule, QueriesModule],
  exports: [CommandsModule, QueriesModule],
})
export class ApplicationModule {}
```

## Feature Root Module

```typescript
import {Module} from '@nestjs/common';
import {ApplicationModule} from './application/application.module';
import {InfrastructureModule} from './infrastructure/infrastructure.module';
import {PresentationModule} from './presentation/presentation.module';

@Module({
  imports: [ApplicationModule, InfrastructureModule, PresentationModule],
})
export class ProductsModule {}
```

## Register in App Module

```typescript
// src/app.module.ts
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [config] }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRootAsync({ ... }),
    SharedModule,
    AuthModule,
    ProductsModule,       // ← add new module here
    OrdersModule,
    InvoicesModule,
  ],
  providers: [
    // Guards GLOBALES — el orden importa. Los guards locales solo complementan este flujo y deben ser DI-safe.
    {provide: APP_GUARD, useClass: JwtAuthGuard},
    {provide: APP_GUARD, useClass: TenantGuard},
    {provide: APP_GUARD, useClass: PermissionGuard},
  ],
})
export class AppModule {}
```

## Injection Patterns

**Symbol-based** (for interfaces/ports — ALWAYS use for repos and gateways):

```typescript
constructor(
  @Inject(PRODUCT_REPOSITORY)
  private readonly productRepo: ProductRepository,
) {}
```

**Class-based** (for concrete NestJS services):

```typescript
constructor(
  private readonly prisma: PrismaService,
  private readonly commandBus: CommandBus,
  private readonly configService: ConfigService,
) {}
```

## `@Global()` no es la forma de resolver un provider que no se ve

Cuando un módulo no encuentra un token, la salida es **importar explícitamente** el módulo que lo
exporta, no marcar al proveedor como `@Global()`. Un módulo global vuelve invisible de dónde viene
cada dependencia y convierte cualquier import olvidado en un acoplamiento silencioso a todo el
grafo. Importar infraestructura en un módulo padre tampoco la hace visible a los hijos: cada
módulo declara lo que consume.

Reserva `@Global()` para módulos deliberadamente transversales (p. ej. un `SharedModule` de
configuración/logging o el módulo de eventos). Si aparece uno más, casi siempre indica un import
faltante en el módulo consumidor.

## Naming Convention for Tokens

| Type         | Token Pattern         | Example                     |
| ------------ | --------------------- | --------------------------- |
| Repository   | `{ENTITY}_REPOSITORY` | `PRODUCT_REPOSITORY`      |
| Gateway      | `{NAME}_GATEWAY`      | `PAYMENT_GATEWAY` |
| Service Port | `{NAME}_SERVICE`      | `NOTIFICATION_SERVICE`      |
| Provider     | `{NAME}_PROVIDER`     | `EXCHANGE_RATE_PROVIDER`    |
