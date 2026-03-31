---
name: event-driven-patterns
description: Patrones de domain events, Transactional Outbox, workers con cron, SqsEventConsumer y retry con exponential backoff. Usar cuando se implementen eventos de dominio, handlers de eventos, workers asíncronos o flujos event-driven entre bounded contexts.
---

# Event-Driven Patterns

Patrones de comunicación asíncrona para proyectos NestJS. Event-driven architecture usando Domain Events, Transactional Outbox Pattern, y SQS como bus de mensajería.

## When to Use

- Publicar un evento de dominio desde un command handler
- Crear un nuevo tipo de evento de dominio (`DomainEvent`)
- Crear un handler de evento (`@EventHandler`)
- Conectar bounded contexts via eventos (ej. Invoice → Subscriptions → Notifications)
- Implementar un cron worker para procesar colas o reintentos
- Usar retry con exponential backoff para operaciones fallibles

## Reference Guide

| Topic                    | Reference                       | Load When                                              |
| ------------------------ | ------------------------------- | ------------------------------------------------------ |
| Domain Events y Handlers | `references/event-patterns.md`  | Creando eventos, handlers, wiring de módulo de eventos |
| Workers y Retry          | `references/worker-patterns.md` | Creando cron workers, retry logic, outbox pattern      |

## Quick Reference

### Event Flow (end-to-end)

```
CommandHandler
  → crea DomainEvent
  → guarda OutboxEvent en transacción (via UoW)
  → publica inmediatamente a SQS (non-blocking)
       ↓ si falla → OutboxWorkerService lo reintenta (EVERY_HOUR)
       ↓ si ok   → SqsEventConsumer lo recibe
                    → EventHandlerRegistry.executeHandlers(event)
                       → handler1.handle(event) → commandBus.execute(...)
                       → handler2.handle(event) → (paralelo)
```

### Key Files

| Component                   | Path                                                                   |
| --------------------------- | ---------------------------------------------------------------------- |
| DomainEvent base            | `src/shared/domain/events/base.event.ts`                               |
| EventHandler decorator      | `src/shared/domain/decorators/event-handler.decorator.ts`              |
| EventHandlerRegistry        | `src/shared/domain/services/event-handler.registry.ts`                 |
| EventBusGateway port        | `src/shared/domain/ports/gateways/event-bus.gateway.ts`                |
| SqsEventConsumer            | `src/shared/infrastructure/consumers/sqs-event.consumer.ts`            |
| OutboxWorkerService         | `src/shared/infrastructure/events/outbox-worker.service.ts`            |
| OutboxEventPublisherService | `src/shared/infrastructure/services/outbox-event-publisher.service.ts` |
| RetryService                | `src/shared/domain/services/retry.service.ts`                          |
| Event example (Invoice)     | `src/invoices/domain/events/invoice-stamped.event.ts`                  |
| Handler example (thin)      | `src/subscriptions/presentation/events/invoice-stamped.handler.ts`     |
| Handler example (rich)      | `src/invoices/presentation/events/generate-pdf.handler.ts`             |
| Cron worker example         | `src/invoices/infrastructure/workers/stamping-retry.worker.ts`         |

### Rules

1. Los eventos se almacenan en el **outbox dentro de la misma transacción** — nunca se publica a SQS directamente sin outbox si el dato debe ser consistente
2. Handlers **no lanzan excepciones** que puedan afectar otros handlers — usan `try/catch` y loguean
3. Handlers delegados (thin) solo llaman a `commandBus.execute(...)` sin lógica adicional
4. Handlers ricos (rich) como `GeneratePdfHandler` pueden hacer varias operaciones pero siempre atrapan errores
5. **Un evento puede tener múltiples handlers** — todos se ejecutan en paralelo vía `Promise.allSettled`
6. Los handlers se ubican en `{module}/presentation/events/` o `{module}/presentation/event-handlers/`
7. `EVENT_NAME` es `static readonly` en la clase del evento y se sigue el formato `{dominio}.{accion}` (ej. `invoice.stamped`)
8. Registrar eventos en el módulo via `sqsConsumer.registerEvents([MyEvent])` en `OnModuleInit`
