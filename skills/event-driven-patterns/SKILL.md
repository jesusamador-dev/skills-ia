---
name: event-driven-patterns
description: Implementar y revisar eventos, outbox, consumidores, workers, retries e idempotencia entre bounded contexts. Aplicar automáticamente cuando cambie publicación, consumo o efectos asíncronos.
---

# Event-Driven Patterns

Patrones de comunicación asíncrona para proyectos NestJS. Event-driven architecture usando Domain Events, Transactional Outbox Pattern y un bus de mensajes (SQS, RabbitMQ, Kafka…) detrás de un port.

Aplicación automática conforme a las instrucciones del proyecto (`AGENTS.md`/`CLAUDE.md`). Lee solo las referencias del área afectada y contrasta las firmas/configuración con el código vigente; los ejemplos no autorizan operaciones externas.

## When to Use

- Publicar un evento de dominio desde un command handler
- Crear un nuevo tipo de evento de dominio (`DomainEvent`)
- Crear un handler de evento (`@EventHandler`)
- Conectar bounded contexts via eventos (ej. Orders → Invoices → Notifications)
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
  → publica inmediatamente al bus de eventos activo (non-blocking)
       ↓ si falla → OutboxWorkerService lo reintenta (EVERY_HOUR)
       ↓ si ok   → el consumidor del bus lo recibe
                    → EventHandlerRegistry.executeHandlers(event)
                       → handler1.handle(event) → commandBus.execute(...)
                       → handler2.handle(event) → (paralelo)
```

El provider del bus (adapter de publicación + consumidor) se selecciona en el wiring de los módulos. Cualquier cambio de provider requiere actualizar ese wiring y el registry de consumidores, además de su configuración y pruebas.

### Key Files (estructura sugerida)

| Component                   | Path                                                                     |
| --------------------------- | ------------------------------------------------------------------------ |
| DomainEvent base            | `src/shared/domain/events/base.event.ts`                                 |
| EventHandler decorator      | `src/shared/domain/decorators/event-handler.decorator.ts`                |
| EventHandlerRegistry        | `src/shared/domain/services/event-handler.registry.ts`                   |
| EventBusGateway port        | `src/shared/domain/ports/gateways/event-bus.gateway.ts`                  |
| Event consumer (adapter)    | `src/shared/infrastructure/consumers/<provider>-event.consumer.ts`       |
| OutboxWorkerService         | `src/shared/infrastructure/events/outbox-worker.service.ts`              |
| OutboxEventPublisherService | `src/shared/infrastructure/services/outbox-event-publisher.service.ts`   |
| Outbox publisher port       | `src/shared/domain/ports/services/outbox-event-publisher.port.ts`        |
| EventConsumerRegistry       | `src/shared/infrastructure/consumers/event-consumer-registry.service.ts` |
| RetryService                | `src/shared/domain/services/retry.service.ts`                            |
| Event example (Order)       | `src/{module}/domain/events/order-created.event.ts`                      |
| Handler example (thin)      | `src/{module}/presentation/events/order-created.handler.ts`              |
| Handler example (rich)      | `src/{module}/presentation/events/process-order.handler.ts`              |
| Cron worker example         | `src/{module}/infrastructure/workers/order-retry.worker.ts`         |

### Rules

1. Los eventos se almacenan en el **outbox dentro de la misma transacción** — nunca se publica al bus de eventos directamente sin outbox si el dato debe ser consistente
2. Handlers propagan fallos de efectos incompletos; `EventHandlerRegistry` espera a todos y lanza si alguno falla para activar retry. Capturar y retornar éxito causa ACK silencioso
3. Handlers delegados (thin) solo llaman a `commandBus.execute(...)` sin lógica adicional
4. La orquestación de múltiples efectos vive en aplicación; usa outbox para eventos de seguimiento consistentes y efectos idempotentes ante redelivery
5. **Un evento puede tener múltiples handlers** — todos se ejecutan en paralelo vía `Promise.allSettled`
6. Los handlers se ubican en `{module}/presentation/events/` o `{module}/presentation/event-handlers/`
7. `EVENT_NAME` es `static readonly` en la clase del evento y usa **tres** segmentos: `{bounded-context}.{entidad}.{acción-en-pasado}` (ej. `auth.user.registered`, `invoices.invoice.paid`). El namespace del BC no es opcional: evita colisiones entre contextos que nombran igual a su entidad.
8. Registrar eventos vía `EventConsumerRegistry.registerEvents([MyEvent])` en `OnModuleInit`. Los módulos de BC dependen solo de este registry, nunca del consumidor concreto.

   **Si olvidas este registro, el evento se pierde en silencio.** El consumidor no sabe deserializar
   la clase, trata el mensaje como _poison message_ y lo manda directo a la DLQ: ningún handler
   corre y no hay reintento. No falla el build ni el arranque, así que solo se descubre por la DLQ
   o porque el efecto nunca ocurrió. Al añadir un evento, registra la clase en el BC **consumidor**
   —no solo en el emisor— y comprueba que su handler se ejecuta.
