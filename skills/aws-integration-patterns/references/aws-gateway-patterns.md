# AWS Gateway Patterns Reference

## 1. Gateway Port Definition (Domain Layer)

Ports live in `src/{module}/domain/ports/gateways/{name}.gateway.ts`. They define the contract; they have zero AWS imports.

```typescript
// src/{module}/domain/ports/gateways/document-storage.gateway.ts

export interface DocumentStorageGateway {
  upload(path: string, content: Buffer | string): Promise<string>; // Returns URL
  download(path: string): Promise<Buffer>;
  delete(path: string): Promise<void>;
  getPresignedUrl?(path: string, expiresInSeconds: number): Promise<string>;
}

// DI token — always a Symbol
export const DOCUMENT_STORAGE_GATEWAY = Symbol('DOCUMENT_STORAGE_GATEWAY');
```

---

## 2. S3 Gateway Pattern

Shared `StorageGateway` handles generic file operations. Use it for CFDI XMLs, PDFs, logos, and other binary content.

### Port (already exists — shared)

```typescript
// src/shared/domain/ports/gateways/storage.gateway.ts

export interface StorageGateway {
  download(path: string, bucket: string): Promise<Buffer>;
  upload(path: string, bucket: string, content: Buffer | string): Promise<string>;
  delete(path: string, bucket: string): Promise<void>;
}

export const STORAGE_GATEWAY = Symbol('STORAGE_GATEWAY');
```

### Adapter Implementation Pattern

```typescript
// src/shared/infrastructure/gateways/s3-storage.gateway.ts
import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  S3ClientConfig,
} from '@aws-sdk/client-s3';
import {Injectable, Logger} from '@nestjs/common';
import {ConfigService} from '@nestjs/config';
import {StorageGateway} from '@/shared/domain/ports/gateways/storage.gateway';

@Injectable()
export class S3StorageGateway implements StorageGateway {
  private readonly logger = new Logger(S3StorageGateway.name);
  private readonly client: S3Client;
  private readonly region: string;

  constructor(private readonly configService: ConfigService) {
    this.region = this.configService.get<string>('AWS_S3_REGION') ?? '';

    const clientConfig: S3ClientConfig = {region: this.region};

    // LocalStack for local development
    if ('local' === this.configService.get<string>('api.env')) {
      clientConfig.endpoint = 'http://localhost:4566';
      clientConfig.forcePathStyle = true; // Required for LocalStack S3
      clientConfig.credentials = {
        accessKeyId: 'test',
        secretAccessKey: 'test',
      };
    }

    if (!this.region) {
      throw new Error('AWS_S3_REGION es requerida para S3StorageGateway.');
    }

    this.client = new S3Client(clientConfig);
  }

  async download(path: string, bucket: string): Promise<Buffer> {
    try {
      const response = await this.client.send(new GetObjectCommand({Bucket: bucket, Key: path}));
      if (!response.Body) {
        throw new Error(`Respuesta vacía de S3 para: ${path}`);
      }
      return Buffer.from(await response.Body.transformToByteArray());
    } catch (error) {
      this.logger.error(`Error descargando ${path}: ${(error as Error).message}`);
      throw new Error(`No se pudo descargar el archivo de S3: ${path}`);
    }
  }

  async upload(path: string, bucket: string, content: Buffer | string): Promise<string> {
    this.logger.log(`Subiendo archivo a S3: s3://${bucket}/${path}`);
    try {
      await this.client.send(new PutObjectCommand({Bucket: bucket, Key: path, Body: content}));
      // Construct public URL (adjust if using presigned or CloudFront)
      return `https://${bucket}.s3.${this.region}.amazonaws.com/${path}`;
    } catch (error) {
      this.logger.error(`Error subiendo ${path}: ${(error as Error).message}`);
      throw new Error(`No se pudo subir el archivo a S3: ${path}`);
    }
  }

  async delete(path: string, bucket: string): Promise<void> {
    try {
      await this.client.send(new DeleteObjectCommand({Bucket: bucket, Key: path}));
    } catch (error) {
      this.logger.error(`Error eliminando ${path}: ${(error as Error).message}`);
      throw new Error(`No se pudo eliminar el archivo de S3: ${path}`);
    }
  }
}
```

### S3 Path Convention

```
CFDI XML:  {organizationId}/{branchId}/{year}/{month}/{uuid}.xml
CFDI PDF:  {organizationId}/{branchId}/{year}/{month}/{uuid}.pdf
CSD certs: csd/{organizationId}/{branchId}/{rfc}.cer / .key
Logos:     logos/{organizationId}/logo.{ext}
```

---

## 3. SQS Gateway Pattern (Event Bus)

Used only for **publishing** domain events. The consumer side is handled by `SqsEventConsumer` (shared infrastructure).

### Port (already exists — shared)

```typescript
// src/shared/domain/ports/gateways/event-bus.gateway.ts

export interface EventBusGateway {
  publish(event: DomainEvent): Promise<void>;
  publishRaw(eventType: string, payload: Record<string, unknown>): Promise<void>;
}

export const EVENT_BUS_GATEWAY = Symbol('EVENT_BUS_GATEWAY');
```

### Key Behaviors of `AwsSqsEventBusGateway`

- Detects FIFO queue by checking if `queueUrl.endsWith('.fifo')`
- FIFO: sets `MessageGroupId = event.aggregateId` (order per aggregate), `MessageDeduplicationId = event.eventId` (5-min dedup window)
- MessageAttributes: `EventType`, `OccurredOn`, `AggregateId` — useful for consumer-side filtering rules
- LocalStack: uses `useQueueUrlAsEndpoint` — the SDK extracts the endpoint from the queue URL itself
- Throws `EventPublishingError` (not `DomainError`) on failure — it's an infrastructure concern

### Usage in Handlers

```typescript
@Inject(EVENT_BUS_GATEWAY)
private readonly eventBus: EventBusGateway

// Publish (throws on failure)
await this.eventBus.publish(new InvoiceStampedEvent({ aggregateId, attributes }));

// Prefer OutboxEventPublisherService.publishNonBlocking() in production flows
// Direct publish is only for handlers that respond to events (no outbox needed)
```

---

## 4. AWS Secrets Manager Gateway Pattern

Used for storing and retrieving CSD (Digital Seal Certificates) private keys and other sensitive credentials.

### Port (already exists — shared)

```typescript
// src/shared/domain/ports/gateways/secret-manager.gateway.ts

export interface SecretManagerGateway {
  getSecret(secretId: string): Promise<string | null>;
  saveSecret(name: string, value: string): Promise<string>; // Returns ARN
  invalidateSecretCache?(secretId: string): void;
  clearSecretCache?(): void;
}

export const SECRET_MANAGER_GATEWAY = Symbol('SECRET_MANAGER_GATEWAY');
```

### Key Behaviors of `AwsSecretsManagerGateway`

- **In-memory cache**: 5-minute TTL (`SECRET_CACHE_TTL_MS = 5 * 60 * 1000`) — avoids repeated calls for CSD keys during high traffic
- `getSecret`: returns `null` for `ResourceNotFoundException` (secret doesn't exist), throws for other errors
- `saveSecret`: creates the secret; if `ResourceExistsException`, updates it instead — upsert semantics
- Cache is invalidated before `saveSecret` writes so subsequent reads get the fresh value
- SecretId can be the short name or the full ARN — both are cached separately

### Naming Convention for Secrets

```
CSD private key:  csd/{organizationId}/{branchId}/private-key
CSD certificate:  csd/{organizationId}/{branchId}/certificate
API credentials:  integrations/{service}/{environment}/{name}
```

### Usage Pattern

```typescript
// In a gateway adapter that needs secrets:
const secret = await this.secretManager.getSecret(`csd/${orgId}/${branchId}/private-key`);
if (!secret) {
  throw new Error(`CSD private key not found for branch ${branchId}`);
}
// Use secret (e.g., private key PEM)
```

---

## 5. Cognito Gateway Pattern (Identity Provider)

Used for user management: inviting users, managing groups, creating machine-to-machine app clients.

### Port (module-specific)

```typescript
// src/auth/domain/ports/gateways/identity-provider.gateway.ts

export interface InviteUserParameters {
  email: string;
  userAttributes?: {name?: string; phoneNumber?: string};
  desiredDeliveryMediums?: ('EMAIL' | 'SMS')[];
  messageAction?: 'RESEND' | 'SUPPRESS';
}

export interface InviteUserResult {
  cognitoUserId: string;
  userStatus: string;
  email: string;
}

export interface IdentityProviderGateway {
  inviteUser(parameters: InviteUserParameters): Promise<InviteUserResult>;
  addUserToGroup(parameters: AddUserToGroupParameters): Promise<void>;
  removeUserFromGroup(parameters: AddUserToGroupParameters): Promise<void>;
  getUser(parameters: GetUserParameters): Promise<CognitoUserInfo | null>;
  disableUser(cognitoUserId: string): Promise<void>;
  createApiClient(parameters: CreateApiClientParameters): Promise<ApiClientCredentials>;
  deleteApiClient(clientId: string): Promise<void>;
  machineLogin(parameters: MachineLoginParameters): Promise<MachineLoginResult>;
}
```

### Adapter Key Behaviors (`CognitoIdentityProvider`)

```typescript
@Injectable()
export class CognitoIdentityProvider implements IdentityProviderGateway {
  private readonly cognitoClient: CognitoIdentityProviderClient;
  private readonly userPoolId: string;

  constructor(
    private readonly httpService: HttpService, // For OAuth token endpoint
    private readonly configService: ConfigService,
  ) {
    const region = this.configService.getOrThrow<string>('aws.region');
    this.userPoolId = this.configService.getOrThrow<string>('aws.cognitoUserPoolId');
    this.cognitoClient = new CognitoIdentityProviderClient({region});
  }
  // ...
}
```

- Uses `AdminCreateUserCommand` for user invitations (server-side creation)
- Groups map to application roles (OWNER, ADMIN, ACCOUNTANT, etc.)
- `machineLogin` uses OAuth2 `client_credentials` flow via Cognito domain endpoint — calls HTTP directly (not SDK)
- `createApiClient` creates a Cognito App Client for M2M access
- `UsernameExistsException` → re-thrown as `ConflictException` (NestJS HTTP)
- `UserNotFoundException` → returns `null` (not an exception) for `getUser`
- No LocalStack mode — Cognito does not have a LocalStack equivalent in this project

### Configuration Variables

```
aws.region              → AWS_REGION
aws.cognitoUserPoolId   → COGNITO_USER_POOL_ID
aws.cognitoDomain       → COGNITO_DOMAIN (e.g., https://auth.lummy.mx)
```

---

## 6. Module-Specific S3 Adapter Pattern

When a module needs S3 access with domain-specific logic (e.g., structured paths, content-type handling), create a dedicated gateway.

```typescript
// src/{module}/domain/ports/gateways/csd-storage.gateway.ts

export interface SaveCsdCertificateParameters {
  organizationId: string;
  branchId: string;
  rfc: string;
  certificateContent: Buffer; // .cer file
  privateKeyContent: Buffer;  // .key file (encrypted)
}

export interface CsdStorageGateway {
  saveCertificate(parameters: SaveCsdCertificateParameters): Promise<{
    certificatePath: string;
    privateKeyPath: string;
  }>;
  downloadCertificate(path: string): Promise<Buffer>;
}

export const CSD_STORAGE_GATEWAY = Symbol('CSD_STORAGE_GATEWAY');

// src/{module}/infrastructure/adapters/gateways/s3-csd-storage.gateway.ts
@Injectable()
export class S3CsdStorageGateway implements CsdStorageGateway {
  constructor(
    @Inject(STORAGE_GATEWAY)
    private readonly storage: StorageGateway, // Delegate to shared S3 gateway
    private readonly configService: ConfigService,
  ) {}

  async saveCertificate(params: SaveCsdCertificateParameters): Promise<{ ... }> {
    const bucket = this.configService.getOrThrow<string>('buckets.csd');
    const certPath = `csd/${params.organizationId}/${params.branchId}/${params.rfc}.cer`;
    const keyPath = `csd/${params.organizationId}/${params.branchId}/${params.rfc}.key`;

    await Promise.all([
      this.storage.upload(certPath, bucket, params.certificateContent),
      this.storage.upload(keyPath, bucket, params.privateKeyContent),
    ]);

    return { certificatePath: certPath, privateKeyPath: keyPath };
  }
}
```

---

## 7. Gateway DI Wiring

### Shared Gateways (`SharedModule`)

```typescript
// src/shared/infrastructure/gateways/gateway.module.ts
@Module({
  providers: [
    {provide: STORAGE_GATEWAY, useClass: S3StorageGateway},
    {provide: SECRET_MANAGER_GATEWAY, useClass: AwsSecretsManagerGateway},
    {provide: EVENT_BUS_GATEWAY, useClass: AwsSqsEventBusGateway},
  ],
  exports: [STORAGE_GATEWAY, SECRET_MANAGER_GATEWAY, EVENT_BUS_GATEWAY],
})
export class GatewayModule {}
```

### Module-Specific Gateway

```typescript
// src/{module}/infrastructure/config/dependency.config.ts
import {Provider} from '@nestjs/common';

export const gatewayProviders: Provider[] = [
  {provide: CSD_STORAGE_GATEWAY, useClass: S3CsdStorageGateway},
  {provide: IDENTITY_PROVIDER_GATEWAY, useClass: CognitoIdentityProvider},
];

// src/{module}/infrastructure/infrastructure.module.ts
@Module({
  imports: [SharedModule], // Gives access to STORAGE_GATEWAY, etc.
  providers: [...repositoryProviders, ...gatewayProviders],
  exports: [...repositoryProviders, ...gatewayProviders],
})
export class InfrastructureModule {}
```

---

## 8. Error Handling Convention

All AWS adapters follow this pattern:

1. Wrap all SDK calls in `try/catch`
2. Log structured error details (`this.logger.error(...)`)
3. Throw plain `Error` with Spanish message — never expose AWS error details to callers
4. Exception: known AWS error codes (e.g., `ResourceNotFoundException`) are caught and handled gracefully (returning `null` or performing upsert)

```typescript
// Pattern
try {
  const result = await this.client.send(command);
  return result.data;
} catch (error) {
  // Known recoverable error
  if (error instanceof Error && error.name === 'ResourceNotFoundException') {
    return null;
  }
  // Unknown/fatal error
  this.logger.error('Error en operación AWS', error instanceof Error ? error.stack : String(error));
  throw new Error('No se pudo completar la operación con AWS. Intenta más tarde.');
}
```

---

## 9. Adding a New AWS Gateway Checklist

1. Create port interface + Symbol in `src/{module}/domain/ports/gateways/{name}.gateway.ts`
2. Create adapter in `src/{module}/infrastructure/adapters/gateways/{aws-service}-{name}.gateway.ts`
   - Inject `ConfigService` for configuration
   - Initialize SDK client in constructor
   - Add LocalStack detection if applicable
3. Add provider to `src/{module}/infrastructure/config/dependency.config.ts`
4. Export from `InfrastructureModule`
5. Write mock in tests (see `aws-testing-mocks.md`)
