# Worker & Retry Patterns Reference

## 1. Cron Worker Structure

Used for background processing: stamping retries, outbox, cleanup tasks. Workers run on a schedule and process batches.

```typescript
// src/{module}/infrastructure/workers/{name}.worker.ts
import {Injectable, Logger, OnModuleDestroy} from '@nestjs/common';
import {Cron, CronExpression} from '@nestjs/schedule';
import {ClusterService} from '@shared/infrastructure/services/cluster.service';

@Injectable()
export class MyWorker implements OnModuleDestroy {
  private readonly logger = new Logger(MyWorker.name);
  private isProcessing = false;
  private isShuttingDown = false;

  // Tune per use case
  private static readonly BATCH_SIZE = 10;
  private static readonly STALE_THRESHOLD_MINUTES = 15;

  constructor(
    @Inject(MY_REPOSITORY) private readonly repo: MyRepository,
    private readonly clusterService: ClusterService,
  ) {}

  onModuleDestroy(): void {
    this.isShuttingDown = true;
    this.logger.log('Worker shutting down...');
  }

  // Primary processing job
  @Cron(CronExpression.EVERY_MINUTE)
  async processPending(): Promise<void> {
    // CRITICAL: only run on the primary cluster instance
    if (!this.clusterService.isPrimaryInstance()) {
      return;
    }

    if (this.isShuttingDown || this.isProcessing) {
      return;
    }

    this.isProcessing = true;

    try {
      const items = await this.repo.findReadyForProcessing(MyWorker.BATCH_SIZE);

      if (items.length === 0) {
        return;
      }

      this.logger.log(`Processing ${String(items.length)} items`);

      let successCount = 0;
      let failureCount = 0;

      for (const item of items) {
        // Check shutdown between items
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        if (this.isShuttingDown) {
          this.logger.log('Stopping processing due to shutdown');
          break;
        }

        const success = await this.processItem(item);
        if (success) {
          successCount++;
        } else {
          failureCount++;
        }
      }

      this.logger.log(
        `Processing complete: ${String(successCount)} ok, ${String(failureCount)} failed`,
      );
    } catch (error) {
      this.logger.error('Error in worker', error instanceof Error ? error.stack : String(error));
    } finally {
      this.isProcessing = false;
    }
  }

  // Cleanup job — run on primary instance only
  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async cleanupOldItems(): Promise<void> {
    if (!this.clusterService.isPrimaryInstance()) {
      return;
    }

    if (this.isShuttingDown) {
      return;
    }

    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 7); // 7-day retention

      const deleted = await this.repo.deleteCompletedBefore(cutoffDate);

      if (deleted > 0) {
        this.logger.log(`Cleaned up ${String(deleted)} old items`);
      }
    } catch (error) {
      this.logger.error('Error in cleanup', error instanceof Error ? error.stack : String(error));
    }
  }

  private async processItem(item: MyEntity): Promise<boolean> {
    try {
      // Mark as in-progress to prevent other workers from picking it up
      item.markAsProcessing();
      await this.repo.update(item);

      // Do the actual work
      // ...

      item.markAsCompleted();
      await this.repo.update(item);

      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to process item ${item.id}: ${message}`);

      const canRetry = item.recordFailure(message);
      await this.repo.update(item);

      if (!canRetry) {
        this.logger.error(`Item ${item.id} permanently failed`);
        await this.handleFinalFailure(item);
      }

      return false;
    }
  }

  private async handleFinalFailure(item: MyEntity): Promise<void> {
    // Publish failure event, notify users, etc.
  }
}
```

---

## 2. Retry with Exponential Backoff — `withRetry`

Use `withRetry` (from `RetryService`) for operations that may fail transiently: S3 uploads, external API calls, database operations.

```typescript
import {withRetry} from '@shared/domain/services/retry.service';

// Basic usage
const result = await withRetry(() => this.storageGateway.upload(path, bucket, content), {
  maxAttempts: 3,
  initialDelayMs: 200,
  maxDelayMs: 2000,
  logger: this.logger,
  operationName: 'S3 XML upload',
});

if (!result.success || !result.data) {
  this.logger.error(`Upload failed after ${String(result.attempts)} attempts`);
  // Handle failure
  return;
}

const uploadedUrl = result.data; // string (S3 URL)
```

### RetryOptions

| Option              | Default       | Description                           |
| ------------------- | ------------- | ------------------------------------- |
| `maxAttempts`       | 3             | Total number of tries                 |
| `initialDelayMs`    | 100           | Delay before 2nd attempt              |
| `maxDelayMs`        | 5000          | Cap on backoff delay                  |
| `backoffMultiplier` | 2             | Multiplier per attempt                |
| `logger`            | undefined     | NestJS Logger instance for retry logs |
| `operationName`     | `'operation'` | Label for log messages                |

### RetryResult

```typescript
interface RetryResult<T> {
  success: boolean;
  data?: T; // Present when success = true
  error?: Error; // Present when success = false
  attempts: number;
}
```

### Checking if an Error is Retryable

```typescript
import {isRetryableError} from '@shared/domain/services/retry.service';

// Retryable patterns: timeout, ECONNRESET, 503, 502, 504, throttle, etc.
if (isRetryableError(error)) {
  // Retry is appropriate
} else {
  // Permanent failure — don't retry
}
```

---

## 3. Transactional Outbox Pattern

Guarantees at-least-once delivery of domain events even if the process crashes after DB write but before SQS publish.

### Publishing from a Handler (using OutboxEventPublisherService)

```typescript
@CommandHandler(MyCommand)
export class MyHandler implements ICommandHandler<MyCommand> {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly uow: UnitOfWorkPort,
    @Inject(OUTBOX_EVENT_REPOSITORY) private readonly outboxRepo: OutboxEventRepository,
    private readonly outboxPublisher: OutboxEventPublisherService,
  ) {}

  async execute(command: MyCommand): Promise<void> {
    // 1. Create domain event
    const domainEvent = new MyDomainEvent({
      aggregateId: entity.id.value,
      attributes: { ... },
    });

    // 2. Create outbox record (helper method)
    const outboxEvent = this.outboxPublisher.createOutboxEvent(
      domainEvent,
      'MyAggregate', // aggregateType for logging/filtering
    );

    // 3. Persist entity + outbox atomically
    await this.uow.executeInTransaction(async (tx: unknown) => {
      await this.entityRepo.save(entity, tx);
      await this.outboxRepo.save(outboxEvent, tx);
    });

    // 4. Attempt immediate publish (non-blocking — won't throw)
    this.outboxPublisher.publishNonBlocking(domainEvent, outboxEvent);

    // OR: blocking publish if you need to know the result
    // await this.outboxPublisher.publishBlocking(domainEvent, outboxEvent);
  }
}
```

### Manual Outbox (without OutboxEventPublisherService)

```typescript
// When you need extra payload in the outbox (e.g., for worker recovery)
const outboxEvent = OutboxEvent.create({
  aggregateType: 'Invoice',
  aggregateId: invoice.id.value,
  eventType: InvoiceStampedEvent.EVENT_NAME,
  payload: {
    aggregateId: stampedEvent.aggregateId,
    eventId: stampedEvent.eventId,
    occurredOn: stampedEvent.occurredOn.toISOString(),
    attributes: stampedEvent.attributes,
    storageRecoveryNeeded: true, // extra field for workers
  },
});
```

### Non-Blocking Publish Pattern (in workers)

```typescript
// Used inside workers or handlers that don't want to block on SQS
private publishEventNonBlocking(event: MyDomainEvent, outboxEvent: OutboxEvent): void {
  this.eventBus
    .publish(event)
    .then(() => {
      outboxEvent.markAsPublished();
      return this.outboxRepo.update(outboxEvent);
    })
    .then(() => {
      this.logger.log(`Event published for aggregate ${event.aggregateId}`);
    })
    .catch((error: unknown) => {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Event publish failed for ${event.aggregateId}. Stored in outbox for retry. Error: ${detail}`,
      );
    });
}
```

---

## 4. Stamping Retry Backoff Schedule (Reference)

The `StampingRetryWorker` uses this backoff for CFDI stamping failures:

| Attempt | Delay      | Strategy                                      |
| ------- | ---------- | --------------------------------------------- |
| 1       | Immediate  | In `CreateInvoiceHandler`                     |
| 2       | +5 minutes | Worker reprocesses                            |
| 3       | +1 hour    | Worker reprocesses                            |
| 4       | +3 hours   | Worker reprocesses                            |
| After 4 | —          | Mark as FAILED, publish `StampingFailedEvent` |

Adapt these intervals for your domain's SLA requirements.

---

## 5. Worker Wiring in InfrastructureModule

```typescript
// src/{module}/infrastructure/infrastructure.module.ts
import {Module} from '@nestjs/common';
import {ScheduleModule} from '@nestjs/schedule';
import {MyWorker} from './workers/my.worker';

@Module({
  imports: [
    ScheduleModule.forRoot(), // Only once per app — or use SharedModule
    // ... other imports
  ],
  providers: [
    MyWorker,
    // ... repositories
  ],
})
export class InfrastructureModule {}
```

Note: `ScheduleModule.forRoot()` is already imported in `EventsModule` (global). Do not duplicate it if the module imports `SharedModule`.

---

## 6. Testing Workers

```typescript
describe('MyWorker', () => {
  let worker: MyWorker;
  let repo: jest.Mocked<MyRepository>;
  let clusterService: jest.Mocked<ClusterService>;

  beforeEach(async () => {
    repo = {
      findReadyForProcessing: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue(undefined),
    } as any;

    clusterService = {
      isPrimaryInstance: jest.fn().mockReturnValue(true),
    } as any;

    const module = await Test.createTestingModule({
      providers: [
        MyWorker,
        {provide: MY_REPOSITORY, useValue: repo},
        {provide: ClusterService, useValue: clusterService},
      ],
    }).compile();

    worker = module.get(MyWorker);
  });

  it('should skip processing if not primary instance', async () => {
    clusterService.isPrimaryInstance.mockReturnValue(false);

    await worker.processPending();

    expect(repo.findReadyForProcessing).not.toHaveBeenCalled();
  });

  it('should process pending items in batches', async () => {
    const mockItem = buildMyEntity({status: 'pending'});
    repo.findReadyForProcessing.mockResolvedValue([mockItem]);

    await worker.processPending();

    expect(repo.update).toHaveBeenCalled();
  });
});
```

---

## 7. SQS Consumer — Key Behaviors

The `SqsEventConsumer` handles these automatically (no action needed from feature modules):

- **Long polling**: 20-second wait reduces costs and empty receives
- **Batch size**: Up to 10 messages per receive call
- **Visibility timeout**: 120 seconds — handlers must complete before this
- **Parallel processing**: All messages in a batch run via `Promise.allSettled`
- **Delete on success**: `acknowledgeMessage` deletes the SQS message
- **Retry on failure**: Sets visibility timeout to 0 for immediate retry
- **DLQ**: After `maxReceiveCount` (configured in SQS), messages go to DLQ automatically
- **LocalStack**: When `api.env === 'local'`, uses `useQueueUrlAsEndpoint` for LocalStack compatibility

### Message Format Expected from SQS

```json
{
  "eventId": "uuid",
  "eventType": "invoice.stamped",
  "aggregateId": "invoice-uuid",
  "occurredOn": "2024-01-01T00:00:00.000Z",
  "attributes": { ... }
}
```

The `eventType` field is used to look up the registered event class and call `fromPrimitives`.
