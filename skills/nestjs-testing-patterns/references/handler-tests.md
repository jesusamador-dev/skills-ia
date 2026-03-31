# Handler Test Patterns

## Command Handler Test

```typescript
import {Test, TestingModule} from '@nestjs/testing';
import {CreateMappingHandler} from './create-mapping.handler';
import {CreateMappingCommand} from './create-mapping.command';
import {
  PRODUCT_MAPPING_REPOSITORY,
  ProductMappingRepository,
} from '@/products/domain/ports/repositories/product-mapping.repository';
import {ProductMapping} from '@/products/domain/entities/product-mapping.entity';

describe('CreateMappingHandler', () => {
  let handler: CreateMappingHandler;
  let mockRepository: jest.Mocked<ProductMappingRepository>;

  beforeEach(async () => {
    // Mock ALL interface methods
    mockRepository = {
      save: jest.fn(),
      update: jest.fn(),
      findById: jest.fn(),
      search: jest.fn(),
      findByExternalId: jest.fn(),
      countByOrganization: jest.fn(),
      bulkUpdateStatus: jest.fn(),
      getStats: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateMappingHandler,
        {
          provide: PRODUCT_MAPPING_REPOSITORY,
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
      expect(mockRepository.save).toHaveBeenCalledWith(expect.any(ProductMapping));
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

    it('should create mapping with correct organization ID', async () => {
      // Arrange
      const command = new CreateMappingCommand('org-specific', {productName: 'Product'}, 'user-1');
      mockRepository.save.mockResolvedValue(undefined);

      // Act
      await handler.execute(command);

      // Assert
      const savedMapping = mockRepository.save.mock.calls[0][0] as ProductMapping;
      expect(savedMapping.organizationId).toBe('org-specific');
    });
  });
});
```

## Query Handler Test

```typescript
import {Test, TestingModule} from '@nestjs/testing';
import {GetMappingByIdHandler} from './get-mapping-by-id.handler';
import {GetMappingByIdQuery} from './get-mapping-by-id.query';
import {PRODUCT_MAPPING_REPOSITORY} from '@/products/domain/ports/repositories/product-mapping.repository';
import {ProductMapping} from '@/products/domain/entities/product-mapping.entity';
import {ClassificationError} from '@/products/domain/errors/classification.errors';

describe('GetMappingByIdHandler', () => {
  let handler: GetMappingByIdHandler;
  let mockRepository: jest.Mocked<ProductMappingRepository>;

  beforeEach(async () => {
    mockRepository = {
      save: jest.fn(),
      update: jest.fn(),
      findById: jest.fn(),
      search: jest.fn(),
      // ... all methods
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetMappingByIdHandler,
        {provide: PRODUCT_MAPPING_REPOSITORY, useValue: mockRepository},
      ],
    }).compile();

    handler = module.get<GetMappingByIdHandler>(GetMappingByIdHandler);
  });

  afterEach(() => jest.clearAllMocks());

  it('should return mapping DTO when found', async () => {
    // Arrange
    const mapping = ProductMapping.fromPrimitives({
      id: 'mapping-1',
      organizationId: 'org-1',
      productName: 'Laptop',
      status: 'classified',
      satProductCode: '43211500',
      confidence: 0.92,
      // ... other fields
    });
    mockRepository.findById.mockResolvedValue(mapping);

    // Act
    const result = await handler.execute(new GetMappingByIdQuery('mapping-1', 'org-1'));

    // Assert
    expect(result.id).toBe('mapping-1');
    expect(result.productName).toBe('Laptop');
    expect(result.satProductCode).toBe('43211500');
  });

  it('should throw when mapping not found', async () => {
    mockRepository.findById.mockResolvedValue(null);

    await expect(handler.execute(new GetMappingByIdQuery('not-found', 'org-1'))).rejects.toThrow(
      ClassificationError,
    );
  });

  it('should throw when mapping belongs to different organization', async () => {
    const mapping = ProductMapping.fromPrimitives({
      id: 'mapping-1',
      organizationId: 'org-OTHER',
      // ...
    });
    mockRepository.findById.mockResolvedValue(mapping);

    await expect(handler.execute(new GetMappingByIdQuery('mapping-1', 'org-1'))).rejects.toThrow(
      ClassificationError,
    );
  });
});
```

## Controller Test

```typescript
describe('ProductMappingsController', () => {
  let controller: ProductMappingsController;
  let mockCommandBus: {execute: jest.Mock};
  let mockQueryBus: {execute: jest.Mock};

  beforeEach(async () => {
    mockCommandBus = {execute: jest.fn()};
    mockQueryBus = {execute: jest.fn()};

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProductMappingsController],
      providers: [
        {provide: CommandBus, useValue: mockCommandBus},
        {provide: QueryBus, useValue: mockQueryBus},
      ],
    }).compile();

    controller = module.get(ProductMappingsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should execute command with correct organization ID', async () => {
    const orgId = 'org-1';
    const dto = {productName: 'Test'};
    mockCommandBus.execute.mockResolvedValue({id: '1', status: 'pending'});

    await controller.create(orgId, {sub: 'user-1'} as any, dto);

    expect(mockCommandBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({organizationId: orgId}),
    );
  });
});
```

## Multiple Dependencies

When handler has multiple injected dependencies:

```typescript
beforeEach(async () => {
  const module = await Test.createTestingModule({
    providers: [
      StampInvoiceHandler,
      {provide: INVOICE_REPOSITORY, useValue: mockInvoiceRepo},
      {provide: STAMPING_GATEWAY, useValue: mockStampingGateway},
      {provide: STORAGE_GATEWAY, useValue: mockStorageGateway},
      {provide: OUTBOX_EVENT_REPOSITORY, useValue: mockOutboxRepo},
    ],
  }).compile();

  handler = module.get(StampInvoiceHandler);
});
```
