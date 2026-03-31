# AWS Testing Mocks Reference

## General Principle

Never use real AWS SDK clients in unit tests. All AWS services are accessed through gateway ports — mock the port, not the SDK. This keeps tests fast, deterministic, and free of network calls.

---

## 1. Mocking the StorageGateway (S3)

```typescript
// Reusable mock factory
const createStorageGatewayMock = (): jest.Mocked<StorageGateway> => ({
  upload: jest.fn().mockResolvedValue('https://bucket.s3.amazonaws.com/path/file.xml'),
  download: jest.fn().mockResolvedValue(Buffer.from('<xml>content</xml>')),
  delete: jest.fn().mockResolvedValue(undefined),
});

// In a test module:
import {STORAGE_GATEWAY, StorageGateway} from '@shared/domain/ports/gateways/storage.gateway';

describe('MyHandler', () => {
  let storageGateway: jest.Mocked<StorageGateway>;

  beforeEach(async () => {
    storageGateway = createStorageGatewayMock();

    const module = await Test.createTestingModule({
      providers: [MyHandler, {provide: STORAGE_GATEWAY, useValue: storageGateway}],
    }).compile();
  });

  it('should upload file and return URL', async () => {
    const expectedUrl = 'https://my-bucket.s3.us-east-1.amazonaws.com/path/file.xml';
    storageGateway.upload.mockResolvedValue(expectedUrl);

    const result = await handler.execute(command);

    expect(storageGateway.upload).toHaveBeenCalledWith(
      expect.stringContaining('path/file.xml'), // path
      'my-bucket', // bucket
      expect.any(Buffer), // content
    );
    expect(result.xmlUrl).toBe(expectedUrl);
  });

  it('should handle upload failure gracefully', async () => {
    storageGateway.upload.mockRejectedValue(new Error('No se pudo subir el archivo a S3'));

    await expect(handler.execute(command)).rejects.toThrow('No se pudo subir el archivo');
  });
});
```

---

## 2. Mocking the EventBusGateway (SQS)

```typescript
import {EVENT_BUS_GATEWAY, EventBusGateway} from '@shared/domain/ports/gateways/event-bus.gateway';
import {InvoiceStampedEvent} from '@/invoices/domain/events/invoice-stamped.event';

const createEventBusMock = (): jest.Mocked<EventBusGateway> => ({
  publish: jest.fn().mockResolvedValue(undefined),
  publishRaw: jest.fn().mockResolvedValue(undefined),
});

describe('StampInvoiceHandler', () => {
  let eventBus: jest.Mocked<EventBusGateway>;

  beforeEach(async () => {
    eventBus = createEventBusMock();

    const module = await Test.createTestingModule({
      providers: [
        StampInvoiceHandler,
        {provide: EVENT_BUS_GATEWAY, useValue: eventBus},
        // ... other deps
      ],
    }).compile();
  });

  it('should publish InvoiceStampedEvent after stamping', async () => {
    await handler.execute(command);

    expect(eventBus.publish).toHaveBeenCalledTimes(1);
    expect(eventBus.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        EVENT_NAME: 'invoice.stamped',
        aggregateId: 'invoice-123',
        attributes: expect.objectContaining({
          uuid: 'sat-uuid-456',
          organizationId: 'org-abc',
        }),
      }),
    );
  });

  it('should still persist even if event publish fails', async () => {
    // publishNonBlocking swallows errors — test that entity is saved anyway
    eventBus.publish.mockRejectedValue(new Error('SQS unavailable'));

    await handler.execute(command);

    expect(invoiceRepo.save).toHaveBeenCalled();
    expect(outboxRepo.save).toHaveBeenCalled();
  });
});
```

---

## 3. Mocking the SecretManagerGateway (Secrets Manager)

```typescript
import {
  SECRET_MANAGER_GATEWAY,
  SecretManagerGateway,
} from '@shared/domain/ports/gateways/secret-manager.gateway';

const createSecretManagerMock = (): jest.Mocked<SecretManagerGateway> => ({
  getSecret: jest.fn().mockResolvedValue('-----BEGIN PRIVATE KEY-----\n...'),
  saveSecret: jest.fn().mockResolvedValue('arn:aws:secretsmanager:us-east-1:123:secret:my-key'),
  invalidateSecretCache: jest.fn(),
  clearSecretCache: jest.fn(),
});

describe('FiscalStampingService', () => {
  let secretManager: jest.Mocked<SecretManagerGateway>;

  beforeEach(async () => {
    secretManager = createSecretManagerMock();

    const module = await Test.createTestingModule({
      providers: [
        FiscalStampingService,
        {provide: SECRET_MANAGER_GATEWAY, useValue: secretManager},
      ],
    }).compile();
  });

  it('should use private key from secrets manager', async () => {
    const privateKeyPem = '-----BEGIN PRIVATE KEY-----\nMOCK_KEY\n-----END PRIVATE KEY-----';
    secretManager.getSecret.mockResolvedValue(privateKeyPem);

    await service.stamp(stampParams);

    expect(secretManager.getSecret).toHaveBeenCalledWith(`csd/${orgId}/${branchId}/private-key`);
  });

  it('should throw when secret is not found', async () => {
    secretManager.getSecret.mockResolvedValue(null);

    await expect(service.stamp(stampParams)).rejects.toThrow();
  });
});
```

---

## 4. Mocking the IdentityProviderGateway (Cognito)

```typescript
import {IdentityProviderGateway} from '@/auth/domain/ports/gateways/identity-provider.gateway';

const createIdentityProviderMock = (): jest.Mocked<IdentityProviderGateway> => ({
  inviteUser: jest.fn().mockResolvedValue({
    cognitoUserId: 'cognito-sub-uuid',
    userStatus: 'FORCE_CHANGE_PASSWORD',
    email: 'user@example.com',
  }),
  addUserToGroup: jest.fn().mockResolvedValue(undefined),
  removeUserFromGroup: jest.fn().mockResolvedValue(undefined),
  getUser: jest.fn().mockResolvedValue({
    cognitoUserId: 'cognito-sub-uuid',
    email: 'user@example.com',
    userStatus: 'CONFIRMED',
    enabled: true,
    groups: ['ADMIN'],
  }),
  disableUser: jest.fn().mockResolvedValue(undefined),
  createApiClient: jest.fn().mockResolvedValue({
    clientId: 'client-id-mock',
    clientSecret: 'client-secret-mock',
  }),
  deleteApiClient: jest.fn().mockResolvedValue(undefined),
  machineLogin: jest.fn().mockResolvedValue({
    access_token: 'mock-jwt-token',
    token_type: 'Bearer',
    expires_in: 3600,
  }),
});

describe('RegisterUserHandler', () => {
  it('should invite user to Cognito on registration', async () => {
    const idp = createIdentityProviderMock();

    // ... module setup with { provide: IDENTITY_PROVIDER_GATEWAY, useValue: idp }

    await handler.execute(command);

    expect(idp.inviteUser).toHaveBeenCalledWith({
      email: 'user@example.com',
      userAttributes: {name: 'John Doe'},
      desiredDeliveryMediums: ['EMAIL'],
    });
    expect(idp.addUserToGroup).toHaveBeenCalledWith({
      cognitoUserId: 'cognito-sub-uuid',
      groupName: 'OWNER',
    });
  });

  it('should handle duplicate user gracefully', async () => {
    const idp = createIdentityProviderMock();
    idp.inviteUser.mockRejectedValue(
      Object.assign(new Error('User exists'), {name: 'UsernameExistsException'}),
    );

    await expect(handler.execute(command)).rejects.toThrow(ConflictException);
  });
});
```

---

## 5. Integration Test Strategy

For integration tests that need to verify actual AWS interactions, use **LocalStack**:

```typescript
// jest.integration.config.ts (separate config for integration tests)
// Tests in src/**/*.integration.spec.ts

describe('S3StorageGateway (integration)', () => {
  let gateway: S3StorageGateway;

  beforeAll(async () => {
    // Assumes LocalStack is running (docker-compose up localstack)
    process.env.api_env = 'local';
    process.env.AWS_S3_REGION = 'us-east-1';

    const module = await Test.createTestingModule({
      providers: [
        S3StorageGateway,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              ({
                AWS_S3_REGION: 'us-east-1',
                'api.env': 'local',
              })[key],
          },
        },
      ],
    }).compile();

    gateway = module.get(S3StorageGateway);
  });

  it('should upload and download a file', async () => {
    const content = Buffer.from('test content');
    const url = await gateway.upload('test/file.txt', 'test-bucket', content);

    expect(url).toContain('test/file.txt');

    const downloaded = await gateway.download('test/file.txt', 'test-bucket');
    expect(downloaded.toString()).toBe('test content');
  });
});
```

---

## 6. Mock for OutboxEventPublisherService

When testing command handlers that use the outbox pattern:

```typescript
import {OutboxEventPublisherService} from '@shared/infrastructure/services/outbox-event-publisher.service';

const createOutboxPublisherMock = (): jest.Mocked<OutboxEventPublisherService> =>
  ({
    publishNonBlocking: jest.fn(), // void — no await
    publishBlocking: jest.fn().mockResolvedValue(undefined),
    createOutboxEvent: jest.fn().mockReturnValue(
      OutboxEvent.create({
        aggregateType: 'Test',
        aggregateId: 'test-id',
        eventType: 'test.event',
        payload: {},
      }),
    ),
  }) as any;

// Usage in test:
const outboxPublisher = createOutboxPublisherMock();

// Assert event was published non-blocking:
expect(outboxPublisher.publishNonBlocking).toHaveBeenCalledWith(
  expect.objectContaining({EVENT_NAME: 'invoice.stamped'}),
  expect.any(Object), // outboxEvent
);
```

---

## 7. AWS SDK v3 — Direct Mock (Last Resort)

Only use this if testing the adapter itself (not a consumer of it).

```typescript
// Testing S3StorageGateway directly — mock the S3Client
import {S3Client, GetObjectCommand, PutObjectCommand} from '@aws-sdk/client-s3';

jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn().mockImplementation(() => ({
    send: jest.fn(),
  })),
  GetObjectCommand: jest.fn(),
  PutObjectCommand: jest.fn(),
  DeleteObjectCommand: jest.fn(),
  S3ClientConfig: {},
}));

describe('S3StorageGateway', () => {
  let gateway: S3StorageGateway;
  let mockSend: jest.Mock;

  beforeEach(() => {
    mockSend = jest.fn();
    (S3Client as jest.Mock).mockImplementation(() => ({send: mockSend}));

    // ... create gateway with mocked ConfigService
  });

  it('should convert S3 body to Buffer on download', async () => {
    const content = 'file content';
    mockSend.mockResolvedValue({
      Body: {
        transformToByteArray: jest.fn().mockResolvedValue(new TextEncoder().encode(content)),
      },
    });

    const result = await gateway.download('path/file.xml', 'bucket-name');

    expect(result.toString('utf-8')).toBe(content);
  });

  it('should throw descriptive error when download fails', async () => {
    mockSend.mockRejectedValue(new Error('NoSuchKey'));

    await expect(gateway.download('path/missing.xml', 'bucket-name')).rejects.toThrow(
      'No se pudo descargar el archivo de S3',
    );
  });
});
```

---

## 8. Environment Variable Setup for Tests

```typescript
// src/test/setup.ts (global Jest setup)
process.env.AWS_REGION = 'us-east-1';
process.env.AWS_S3_REGION = 'us-east-1';
process.env.AWS_SQS_QUEUE_URL = 'https://sqs.us-east-1.amazonaws.com/000000000000/test-queue.fifo';
process.env.COGNITO_USER_POOL_ID = 'us-east-1_testpool';
process.env.COGNITO_DOMAIN = 'https://auth.test.lummy.mx';
process.env.NODE_ENV = 'test';
```
