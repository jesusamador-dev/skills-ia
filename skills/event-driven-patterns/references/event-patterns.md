# Event Patterns Reference

## 1. Domain Event Definition

```typescript
// src/{module}/domain/events/{event-name}.event.ts
import {DomainEvent} from '@shared/domain/events/base.event';

// 1. Define typed attributes interface
export interface InvoiceStampedEventAttributes {
  uuid: string;
  organizationId: string;
  userId: string;
  branchId: string;
  documentType: string;
  total: number;
  currency: string;
  stampedAt: string;
  customerRfc: string;
  // Optional fields
  serie?: string;
  folio?: string;
  customerEmail?: string;
}

// 2. Extend DomainEvent
export class InvoiceStampedEvent extends DomainEvent {
  // EVENT_NAME: kebab-case, formato '{dominio}.{accion}'
  static readonly EVENT_NAME = 'invoice.stamped';
  readonly EVENT_NAME = InvoiceStampedEvent.EVENT_NAME;

  // Narrow the attributes type
  declare readonly attributes: InvoiceStampedEventAttributes;

  constructor(parameters: {
    aggregateId: string;
    eventId?: string; // Auto-generated if omitted (UUID)
    occurredOn?: Date; // Defaults to new Date()
    attributes: InvoiceStampedEventAttributes;
  }) {
    super(parameters);
    this.attributes = parameters.attributes;
  }

  // Required for deserialization from SQS/Outbox
  static override fromPrimitives(parameters: {
    aggregateId: string;
    eventId: string;
    occurredOn: Date;
    attributes: InvoiceStampedEventAttributes;
  }): InvoiceStampedEvent {
    return new InvoiceStampedEvent(parameters);
  }
}
```

---

## 2. Publishing Events from a Command Handler

The pattern always uses the **Transactional Outbox**:

1. Create the domain event
2. Create an `OutboxEvent` record
3. Persist both in the same transaction (via `UnitOfWorkPort`)
4. Publish immediately (non-blocking) — OutboxWorker handles failures

```typescript
// src/{module}/application/commands/{action}/{action}.handler.ts
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger } from '@nestjs/common';
import { OutboxEvent } from '@shared/domain/entities/outbox-event.entity';
import { OutboxEventPublisherService } from '@shared/infrastructure/services/outbox-event-publisher.service';
import { UNIT_OF_WORK, UnitOfWorkPort } from '@shared/domain/ports/repositories/unit-of-work.port';
import { OUTBOX_EVENT_REPOSITORY, OutboxEventRepository }
  from '@shared/domain/ports/repositories/outbox-event.repository';
import { InvoiceStampedEvent } from '@/invoices/domain/events/invoice-stamped.event';

@CommandHandler(StampInvoiceCommand)
export class StampInvoiceHandler implements ICommandHandler<StampInvoiceCommand> {
  private readonly logger = new Logger(StampInvoiceHandler.name);

  constructor(
    @Inject(INVOICE_REPOSITORY) private readonly invoiceRepo: InvoiceRepository,
    @Inject(UNIT_OF_WORK) private readonly uow: UnitOfWorkPort,
    @Inject(OUTBOX_EVENT_REPOSITORY) private readonly outboxRepo: OutboxEventRepository,
    private readonly outboxPublisher: OutboxEventPublisherService,
  ) {}

  async execute(command: StampInvoiceCommand): Promise<void> {
    const invoice = await this.invoiceRepo.findById(command.invoiceId);

    // 1. Perform business operation
    invoice.markAsStamped({ uuid: command.uuid, ... });

    // 2. Create domain event
    const stampedEvent = new InvoiceStampedEvent({
      aggregateId: invoice.id.value,
      attributes: {
        uuid: command.uuid,
        organizationId: invoice.organizationId,
        userId: invoice.userId,
        // ... all required attributes
      },
    });

    // 3. Create outbox record
    const outboxEvent = this.outboxPublisher.createOutboxEvent(stampedEvent, 'Invoice');

    // 4. Persist entity + outbox in ONE transaction
    await this.uow.executeInTransaction(async (tx: unknown) => {
      await this.invoiceRepo.save(invoice, tx);
      await this.outboxRepo.save(outboxEvent, tx);
    });

    // 5. Publish immediately (non-blocking) — OutboxWorker handles failure
    this.outboxPublisher.publishNonBlocking(stampedEvent, outboxEvent);

    this.logger.log(`Invoice ${invoice.id.value} stamped, event queued`);
  }
}
```

---

## 3. Event Handler — Thin (Delegator)

Use this when the handler only needs to trigger a command in another bounded context. No business logic in the handler.

```typescript
// src/{module}/presentation/events/{event-name}.handler.ts
import {Injectable} from '@nestjs/common';
import {CommandBus} from '@nestjs/cqrs';
import {EventHandler, IEventHandler} from '@shared/domain/decorators/event-handler.decorator';
import {InvoiceStampedEvent} from '@/invoices/domain/events/invoice-stamped.event';
import {ConsumeQuotaCommand} from '@/subscriptions/application/commands/consume-quota/consume-quota.command';

@EventHandler(InvoiceStampedEvent) // Associates handler with event class
@Injectable()
export class InvoiceStampedEventHandler implements IEventHandler<InvoiceStampedEvent> {
  constructor(private readonly commandBus: CommandBus) {}

  async handle(event: InvoiceStampedEvent): Promise<void> {
    await this.commandBus.execute(
      new ConsumeQuotaCommand(event.attributes.userId, event.attributes.organizationId),
    );
  }
}
```

---

## 4. Event Handler — Rich (With Logic)

Use this when the handler needs to do multiple steps, access gateways, or publish follow-up events.

```typescript
// src/{module}/presentation/events/{event-name}.handler.ts
import {Inject, Injectable, Logger} from '@nestjs/common';
import {EventHandler, IEventHandler} from '@shared/domain/decorators/event-handler.decorator';
import {EVENT_BUS_GATEWAY, EventBusGateway} from '@shared/domain/ports/gateways/event-bus.gateway';

@EventHandler(InvoiceStampedEvent)
@Injectable()
export class GeneratePdfHandler implements IEventHandler<InvoiceStampedEvent> {
  private readonly logger = new Logger(GeneratePdfHandler.name);

  constructor(
    @Inject(INVOICE_REPOSITORY) private readonly invoiceRepo: InvoiceRepository,
    @Inject(STORAGE_GATEWAY) private readonly storage: StorageGateway,
    @Inject(EVENT_BUS_GATEWAY) private readonly eventBus: EventBusGateway,
  ) {}

  async handle(event: InvoiceStampedEvent): Promise<void> {
    const {uuid, organizationId, xmlUrl} = event.attributes;
    const invoiceId = event.aggregateId;

    try {
      // 1. Guard clauses first
      if (!xmlUrl) {
        this.logger.warn(`No xmlUrl for invoice ${invoiceId}, skipping PDF generation`);
        return;
      }

      // 2. Do business work
      const xml = await this.storage.download(this.extractPath(xmlUrl), this.bucketName);
      const pdf = await this.pdfService.generate(xml.toString('utf-8'));

      // 3. Publish follow-up event if needed
      await this.eventBus.publish(
        new InvoicePdfGeneratedEvent({
          aggregateId: invoiceId,
          attributes: {uuid, organizationId, pdfUrl: '...'},
        }),
      );
    } catch (error) {
      // NEVER re-throw — failure must not block other handlers
      this.logger.error(
        `PDF generation failed for invoice ${invoiceId}: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  private extractPath(url: string): string {
    try {
      return new URL(url).pathname.substring(1);
    } catch {
      return url;
    }
  }
}
```

---

## 5. Registering Events in a Module (OnModuleInit)

Each module must register the event classes it publishes so `SqsEventConsumer` can deserialize them.

```typescript
// src/{module}/{module}.module.ts (or events.module.ts)
import {Module, OnModuleInit} from '@nestjs/common';
import {SqsEventConsumer} from '@shared/infrastructure/consumers/sqs-event.consumer';
import {InvoiceStampedEvent} from '@/invoices/domain/events/invoice-stamped.event';
import {InvoicePdfGeneratedEvent} from '@/invoices/domain/events/invoice-pdf-generated.event';
import {GeneratePdfHandler} from './presentation/events/generate-pdf.handler';
import {InvoicePdfGeneratedEmailHandler} from './presentation/events/invoice-pdf-generated-email.handler';

@Module({
  providers: [
    GeneratePdfHandler,
    InvoicePdfGeneratedEmailHandler,
    // ... other providers
  ],
})
export class InvoicesEventsModule implements OnModuleInit {
  constructor(private readonly sqsConsumer: SqsEventConsumer) {}

  onModuleInit(): void {
    // Register event classes for deserialization
    this.sqsConsumer.registerEvents([InvoiceStampedEvent, InvoicePdfGeneratedEvent]);
  }
}
```

---

## 6. Multiple Handlers Per Event

One event can have multiple `@EventHandler` decorated classes. They all execute in **parallel** via `Promise.allSettled`. One handler failing does not stop the others.

```typescript
// Module A handler
@EventHandler(InvoiceStampedEvent)
@Injectable()
export class ConsumeQuotaOnStampedHandler implements IEventHandler<InvoiceStampedEvent> { ... }

// Module B handler (same event)
@EventHandler(InvoiceStampedEvent)
@Injectable()
export class GeneratePdfOnStampedHandler implements IEventHandler<InvoiceStampedEvent> { ... }

// Module C handler (same event)
@EventHandler(InvoiceStampedEvent)
@Injectable()
export class SendNotificationOnStampedHandler implements IEventHandler<InvoiceStampedEvent> { ... }

// All three execute in parallel when invoice.stamped arrives
```

---

## 7. Testing Event Handlers

```typescript
// src/{module}/presentation/events/{handler}.spec.ts
import {Test} from '@nestjs/testing';
import {CommandBus} from '@nestjs/cqrs';

describe('InvoiceStampedEventHandler', () => {
  let handler: InvoiceStampedEventHandler;
  let commandBus: jest.Mocked<CommandBus>;

  beforeEach(async () => {
    commandBus = {execute: jest.fn().mockResolvedValue(undefined)} as any;

    const module = await Test.createTestingModule({
      providers: [InvoiceStampedEventHandler, {provide: CommandBus, useValue: commandBus}],
    }).compile();

    handler = module.get(InvoiceStampedEventHandler);
  });

  it('should execute ConsumeQuotaCommand with event data', async () => {
    const event = new InvoiceStampedEvent({
      aggregateId: 'invoice-123',
      attributes: {
        userId: 'user-abc',
        organizationId: 'org-xyz',
        uuid: 'uuid-folio',
        // ... rest of attributes
      },
    });

    await handler.handle(event);

    expect(commandBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-abc',
        organizationId: 'org-xyz',
      }),
    );
  });
});
```

---

## 8. Testing: Mock EventBus

```typescript
// In command handler tests
const mockEventBus: jest.Mocked<EventBusGateway> = {
  publish: jest.fn().mockResolvedValue(undefined),
  publishRaw: jest.fn().mockResolvedValue(undefined),
};

// In module setup:
{ provide: EVENT_BUS_GATEWAY, useValue: mockEventBus }

// Assert event was published:
expect(mockEventBus.publish).toHaveBeenCalledWith(
  expect.objectContaining({
    EVENT_NAME: 'invoice.stamped',
    aggregateId: 'invoice-123',
  }),
);
```

---

## 9. Event Naming Convention

| Domain       | Action                    | EVENT_NAME                       |
| ------------ | ------------------------- | -------------------------------- |
| invoice      | stamped                   | `invoice.stamped`                |
| invoice      | pdf-generated             | `invoice.pdf-generated`          |
| invoice      | stamping-failed           | `invoice.stamping-failed`        |
| subscription | activated                 | `subscription.activated`         |
| subscription | quota-consumed            | `subscription.quota-consumed`    |
| auth         | user-registered           | `auth.user-registered`           |
| auth         | suspicious-login-detected | `auth.suspicious-login-detected` |

Format: `{bounded-context}.{past-tense-action}` using kebab-case.
