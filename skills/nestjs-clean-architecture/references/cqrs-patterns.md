# CQRS Patterns Reference

## Command (Write Operation)

### Command Class

```typescript
// src/{feature}/application/commands/{action}/{action}.command.ts

export interface CreateMappingData {
  productName: string;
  productDescription?: string;
  externalId?: string;
  unitOfMeasure?: string;
}

export class CreateMappingCommand {
  constructor(
    public readonly organizationId: string,
    public readonly data: CreateMappingData,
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
  PRODUCT_MAPPING_REPOSITORY,
  ProductMappingRepository,
} from '@/products/domain/ports/repositories/product-mapping.repository';

export interface CreateMappingResult {
  id: string;
  status: string;
}

@CommandHandler(CreateMappingCommand)
export class CreateMappingHandler implements ICommandHandler<CreateMappingCommand> {
  private readonly logger = new Logger(CreateMappingHandler.name);

  constructor(
    @Inject(PRODUCT_MAPPING_REPOSITORY)
    private readonly mappingRepo: ProductMappingRepository,
  ) {}

  async execute(command: CreateMappingCommand): Promise<CreateMappingResult> {
    this.logger.log(`Creating mapping for org ${command.organizationId}`);

    const mapping = ProductMapping.create({
      organizationId: command.organizationId,
      productName: command.data.productName,
      productDescription: command.data.productDescription,
      externalId: command.data.externalId,
      source: ExternalSource.create('API'),
    });

    await this.mappingRepo.save(mapping);

    this.logger.log(`Mapping created: ${mapping.id.value}`);

    return {
      id: mapping.id.value,
      status: mapping.status,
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
  CreateMappingHandler,
  BulkConfirmMappingsHandler,
  ReclassifyMappingHandler,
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

export class GetMappingByIdQuery implements IQuery {
  constructor(
    public readonly mappingId: string,
    public readonly organizationId: string,
  ) {}
}
```

### Query Handler

```typescript
// src/{feature}/application/queries/{query}/{query}.handler.ts

import {IQueryHandler, QueryHandler} from '@nestjs/cqrs';
import {Inject, Logger} from '@nestjs/common';

export interface ProductMappingDetailDto {
  id: string;
  productName: string;
  satProductCode: string | null;
  satProductDescription: string | null;
  confidence: number | null;
  status: string;
}

@QueryHandler(GetMappingByIdQuery)
export class GetMappingByIdHandler implements IQueryHandler<
  GetMappingByIdQuery,
  ProductMappingDetailDto
> {
  private readonly logger = new Logger(GetMappingByIdHandler.name);

  constructor(
    @Inject(PRODUCT_MAPPING_REPOSITORY)
    private readonly mappingRepository: ProductMappingRepository,
  ) {}

  async execute(query: GetMappingByIdQuery): Promise<ProductMappingDetailDto> {
    const mapping = await this.mappingRepository.findById(query.mappingId);

    if (!mapping) {
      throw ClassificationError.productNotFound(query.mappingId);
    }

    if (mapping.organizationId !== query.organizationId) {
      throw ClassificationError.productNotFound(query.mappingId);
    }

    return this.mapToDto(mapping);
  }

  private mapToDto(mapping: ProductMapping): ProductMappingDetailDto {
    const primitives = mapping.toPrimitives();
    return {
      id: primitives.id,
      productName: primitives.productName,
      satProductCode: primitives.satProductCode,
      satProductDescription: primitives.satProductDescription,
      confidence: primitives.confidence,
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

const queryHandlers = [GetMappingByIdHandler, ListMappingsHandler, GetMappingsStatsHandler];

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
