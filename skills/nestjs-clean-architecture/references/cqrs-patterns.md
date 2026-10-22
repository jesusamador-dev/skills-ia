# CQRS Patterns Reference

Los tipos y módulos de ejemplo son ilustrativos; comprueba las firmas reales antes de copiar. Los handlers dependen de ports; solo los archivos de composición NestJS importan módulos de infraestructura.

## Command (Write Operation)

### Command Class

```typescript
// src/{feature}/application/commands/{action}/{action}.command.ts

export interface CreateProductData {
  productName: string;
  productDescription?: string;
  externalId?: string;
  unitOfMeasure?: string;
}

export class CreateProductCommand {
  constructor(
    public readonly tenantId: string,
    public readonly data: CreateProductData,
    public readonly userId: string,
  ) {}
}
```

### Command Handler

```typescript
// src/{feature}/application/commands/{action}/{action}.handler.ts

import {CommandHandler, ICommandHandler} from '@nestjs/cqrs';
import {Inject, Logger} from '@nestjs/common';
import {
  PRODUCT_REPOSITORY,
  ProductRepository,
} from '@/products/domain/ports/repositories/product.repository';

export interface CreateProductResult {
  id: string;
  status: string;
}

@CommandHandler(CreateProductCommand)
export class CreateProductHandler implements ICommandHandler<CreateProductCommand> {
  private readonly logger = new Logger(CreateProductHandler.name);

  constructor(
    @Inject(PRODUCT_REPOSITORY)
    private readonly productRepo: ProductRepository,
  ) {}

  async execute(command: CreateProductCommand): Promise<CreateProductResult> {
    this.logger.log({message: 'Creando producto', tenantId: command.tenantId});

    const product = Product.create({
      tenantId: command.tenantId,
      productName: command.data.productName,
      productDescription: command.data.productDescription,
      externalId: command.data.externalId,
      source: ProductSource.create('API'),
    });

    await this.productRepo.save(product);

    this.logger.log({message: 'Producto creado', productId: product.id.value});

    return {
      id: product.id.value,
      status: product.status,
    };
  }
}
```

### Commands Module

```typescript
// src/{feature}/application/commands/commands.module.ts

import {Module} from '@nestjs/common';
import {CqrsModule} from '@nestjs/cqrs';
import {InfrastructureModule} from '../../infrastructure/infrastructure.module';

const commandHandlers = [
  CreateProductHandler,
  BulkPublishProductsHandler,
  ArchiveProductHandler,
];

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [...commandHandlers],
  exports: [...commandHandlers],
})
export class CommandsModule {}
```

---

## Query (Read Operation)

### Query Class

```typescript
// src/{feature}/application/queries/{query}/{query}.query.ts

import {IQuery} from '@nestjs/cqrs';

export class GetProductByIdQuery implements IQuery {
  constructor(
    public readonly productId: string,
    public readonly tenantId: string,
  ) {}
}
```

### Query Handler

```typescript
// src/{feature}/application/queries/{query}/{query}.handler.ts

import {IQueryHandler, QueryHandler} from '@nestjs/cqrs';
import {Inject, Logger} from '@nestjs/common';

export interface ProductDetailDto {
  id: string;
  productName: string;
  categoryCode: string | null;
  categoryName: string | null;
  price: number | null;
  status: string;
}

@QueryHandler(GetProductByIdQuery)
export class GetProductByIdHandler implements IQueryHandler<GetProductByIdQuery, ProductDetailDto> {
  private readonly logger = new Logger(GetProductByIdHandler.name);

  constructor(
    @Inject(PRODUCT_REPOSITORY)
    private readonly productRepository: ProductRepository,
  ) {}

  async execute(query: GetProductByIdQuery): Promise<ProductDetailDto> {
    // El port del ejemplo exige scope; adapta también su implementación y tests.
    const product = await this.productRepository.findById(query.productId, query.tenantId);

    if (!product) {
      throw ProductError.productNotFound(query.productId);
    }

    if (product.tenantId !== query.tenantId) {
      throw ProductError.productNotFound(query.productId);
    }

    return this.mapToDto(product);
  }

  private mapToDto(product: Product): ProductDetailDto {
    const primitives = product.toPrimitives();
    return {
      id: primitives.id,
      productName: primitives.productName,
      categoryCode: primitives.categoryCode,
      categoryName: primitives.categoryName,
      price: primitives.price,
      status: primitives.status,
    };
  }
}
```

### Queries Module

```typescript
import {Module} from '@nestjs/common';
import {CqrsModule} from '@nestjs/cqrs';
import {InfrastructureModule} from '../../infrastructure/infrastructure.module';

const queryHandlers = [GetProductByIdHandler, ListProductsHandler, GetProductsStatsHandler];

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [...queryHandlers],
  exports: [...queryHandlers],
})
export class QueriesModule {}
```

---

## Application Module (combines Commands + Queries)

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
