# Handler Test Patterns

Los snippets usan tipos de ejemplo: adapta factories, firmas y aliases a artefactos reales. Tests en `test/unit/` importan producción con `@/` o `@shared/`, no con una ruta relativa que presuponga tests dentro de src. Asegura estado observable y errores concretos, además de llamadas al port.

## Command Handler Test

```typescript
import {Test, TestingModule} from '@nestjs/testing';
import {CreateMappingHandler} from '@/products/application/commands/create-mapping/create-mapping.handler';
import {CreateMappingCommand} from '@/products/application/commands/create-mapping/create-mapping.command';
import {
  MY_ENTITY_REPOSITORY,
  MyEntityRepository,
} from '@/products/domain/ports/repositories/my-entity.repository';
import {MyEntity} from '@/products/domain/entities/my-entity.entity';

describe('CreateMappingHandler', () => {
  let handler: CreateMappingHandler;
  let mockRepository: jest.Mocked<Pick<MyEntityRepository, 'save'>>;

  beforeEach(async () => {
    // Mock only the port methods exercised by this handler.
    mockRepository = {
      save: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateMappingHandler,
        {
          provide: MY_ENTITY_REPOSITORY,
          useValue: mockRepository,
        },
      ],
    }).compile();

    handler = module.get<CreateMappingHandler>(CreateMappingHandler);
  });

  afterEach(() => jest.clearAllMocks());

  describe('execute', () => {
    it('should create a mapping when valid data is provided', async () => {
      // Arrange
      const command = new CreateMappingCommand(
        'org-123',
        {productName: 'Laptop HP', externalId: 'SKU-001'},
        'user-456',
      );
      mockRepository.save.mockResolvedValue(undefined);

      // Act
      const result = await handler.execute(command);

      // Assert
      expect(mockRepository.save).toHaveBeenCalledTimes(1);
      expect(mockRepository.save).toHaveBeenCalledWith(expect.any(MyEntity));
      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
    });

    it('should throw when repository save fails', async () => {
      // Arrange
      const command = new CreateMappingCommand('org-123', {productName: 'Test'}, 'user-456');
      mockRepository.save.mockRejectedValue(new Error('Connection lost'));

      // Act & Assert
      await expect(handler.execute(command)).rejects.toThrow('Connection lost');
    });

    it('should create mapping with correct tenant ID', async () => {
      // Arrange
      const command = new CreateMappingCommand('org-specific', {productName: 'Product'}, 'user-1');
      mockRepository.save.mockResolvedValue(undefined);

      // Act
      await handler.execute(command);

      // Assert
      const savedMapping = mockRepository.save.mock.calls[0][0];
      expect(savedMapping.tenantId).toBe('org-specific');
    });
  });
});
```

## Query Handler Test

```typescript
import {Test, TestingModule} from '@nestjs/testing';
import {GetMappingByIdHandler} from '@/products/application/queries/get-mapping-by-id/get-mapping-by-id.handler';
import {GetEntityByIdQuery} from '@/products/application/queries/get-mapping-by-id/get-mapping-by-id.query';
import {MY_ENTITY_REPOSITORY} from '@/products/domain/ports/repositories/my-entity.repository';
import {MyEntity} from '@/products/domain/entities/my-entity.entity';
import {MyDomainError} from '@/products/domain/errors/domain.errors';

describe('GetMappingByIdHandler', () => {
  let handler: GetMappingByIdHandler;
  let mockRepository: jest.Mocked<Pick<MyEntityRepository, 'findById'>>;

  beforeEach(async () => {
    mockRepository = {
      findById: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [GetMappingByIdHandler, {provide: MY_ENTITY_REPOSITORY, useValue: mockRepository}],
    }).compile();

    handler = module.get<GetMappingByIdHandler>(GetMappingByIdHandler);
  });

  afterEach(() => jest.clearAllMocks());

  it('should return mapping DTO when found', async () => {
    // Arrange
    const mapping = MyEntity.fromPrimitives({
      id: 'mapping-1',
      tenantId: 'org-1',
      productName: 'Laptop',
      status: 'classified',
      satProductCode: '43211500',
      confidence: 0.92,
      // ... other fields
    });
    mockRepository.findById.mockResolvedValue(mapping);

    // Act
    const result = await handler.execute(new GetEntityByIdQuery('mapping-1', 'org-1'));

    // Assert
    expect(result.id).toBe('mapping-1');
    expect(result.productName).toBe('Laptop');
    expect(result.satProductCode).toBe('43211500');
  });

  it('should throw when mapping not found', async () => {
    mockRepository.findById.mockResolvedValue(null);

    await expect(handler.execute(new GetEntityByIdQuery('not-found', 'org-1'))).rejects.toThrow(
      MyDomainError,
    );
  });

  it('should throw when mapping belongs to different tenant', async () => {
    const mapping = MyEntity.fromPrimitives({
      id: 'mapping-1',
      tenantId: 'org-OTHER',
      // ...
    });
    mockRepository.findById.mockResolvedValue(mapping);

    await expect(handler.execute(new GetEntityByIdQuery('mapping-1', 'org-1'))).rejects.toThrow(
      MyDomainError,
    );
  });
});
```

## Controller Test

Esta invocación directa comprueba delegación. Para guards, pipes, DTO validation y serialización usa HTTP contra una app Fastify inicializada con la configuración real relevante. No acredites auth por este test.

```typescript
describe('MyEntityController', () => {
  let controller: MyEntityController;
  let mockCommandBus: {execute: jest.Mock};
  let mockQueryBus: {execute: jest.Mock};

  beforeEach(async () => {
    mockCommandBus = {execute: jest.fn()};
    mockQueryBus = {execute: jest.fn()};

    const module: TestingModule = await Test.createTestingModule({
      controllers: [MyEntityController],
      providers: [
        {provide: CommandBus, useValue: mockCommandBus},
        {provide: QueryBus, useValue: mockQueryBus},
      ],
    }).compile();

    controller = module.get(MyEntityController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should execute command with correct tenant ID', async () => {
    const tenantId = 'test-tenant-1';
    const dto = {productName: 'Test'};
    mockCommandBus.execute.mockResolvedValue({id: '1', status: 'pending'});

    // identity: fixture válida de AuthenticatedIdentity, usando su factory real.
    await controller.create(tenantId, identity, dto);

    expect(mockCommandBus.execute).toHaveBeenCalledWith(expect.objectContaining({tenantId}));
  });
});
```

## Multiple Dependencies

When handler has multiple injected dependencies:

```typescript
beforeEach(async () => {
  const module = await Test.createTestingModule({
    providers: [
      CreateOrderHandler,
      {provide: ORDER_REPOSITORY, useValue: mockOrderRepo},
      {provide: EXTERNAL_PROCESSING_GATEWAY, useValue: mockProcessingGateway},
      {provide: STORAGE_GATEWAY, useValue: mockStorageGateway},
      {provide: OUTBOX_EVENT_REPOSITORY, useValue: mockOutboxRepo},
    ],
  }).compile();

  handler = module.get(CreateOrderHandler);
});
```
