# Dependency Injection & Module Wiring Reference

## DI Config

Centralized in `infrastructure/config/dependency.config.ts`:

```typescript
import {Provider} from '@nestjs/common';
import {PRODUCT_MAPPING_REPOSITORY} from '@/products/domain/ports/repositories/product-mapping.repository';
import {SAT_CATALOG_LOCAL_REPOSITORY} from '@/products/domain/ports/repositories/sat-catalog-local.repository';
import {AI_CLASSIFICATION_GATEWAY} from '@/products/domain/ports/gateways/ai-classification.gateway';
import {PrismaProductMappingRepository} from '../adapters/repositories/prisma/prisma-product-mapping.repository';
import {PrismaSatCatalogRepository} from '../adapters/repositories/prisma/prisma-sat-catalog.repository';
import {GeminiClassificationGateway} from '../adapters/gateways/gemini-classification.gateway';

export const repositoryProviders: Provider[] = [
  {provide: PRODUCT_MAPPING_REPOSITORY, useClass: PrismaProductMappingRepository},
  {provide: SAT_CATALOG_LOCAL_REPOSITORY, useClass: PrismaSatCatalogRepository},
];

export const gatewayProviders: Provider[] = [
  {provide: AI_CLASSIFICATION_GATEWAY, useClass: GeminiClassificationGateway},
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
    PermissionsModule,
    SharedModule,
    AuthModule,
    BillingModule,
    InvoicingModule,
    ProductsModule,       // ← add new module here
    SubscriptionsModule,
    NotificationsModule,
    OrganizationsModule,
    ReferralsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_INTERCEPTOR, useClass: AuthenticationContextInterceptor },
  ],
})
export class AppModule {}
```

## Injection Patterns

**Symbol-based** (for interfaces/ports — ALWAYS use for repos and gateways):

```typescript
constructor(
  @Inject(PRODUCT_MAPPING_REPOSITORY)
  private readonly mappingRepo: ProductMappingRepository,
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

## Naming Convention for Tokens

| Type         | Token Pattern         | Example                      |
| ------------ | --------------------- | ---------------------------- |
| Repository   | `{ENTITY}_REPOSITORY` | `PRODUCT_MAPPING_REPOSITORY` |
| Gateway      | `{NAME}_GATEWAY`      | `AI_CLASSIFICATION_GATEWAY`  |
| Service Port | `{NAME}_SERVICE`      | `STAMPING_SERVICE`           |
| Provider     | `{NAME}_PROVIDER`     | `EXCHANGE_RATE_PROVIDER`     |
