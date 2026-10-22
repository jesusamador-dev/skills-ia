# Domain events y entrega confiable

## Contratos

Localiza y lee las firmas antes de extenderlas (rutas sugeridas):

- `src/shared/domain/events/base.event.ts`: identidad, serialización y `DomainEventClass`.
- `src/shared/domain/ports/services/outbox-event-publisher.port.ts`: `OUTBOX_EVENT_PUBLISHER_PORT` y `OutboxEventPublisherPort`.
- `src/shared/domain/ports/repositories/unit-of-work.port.ts`: `executeInTransaction`; recibe un contexto opaco, no un tipo del ORM en aplicación.
- `src/shared/application/services/outbox-aggregate.service.ts`: persistencia/publicación de eventos de aggregates cuando el BC ya usa ese flujo.
- `src/shared/infrastructure/consumers/event-consumer-registry.service.ts`: registro de clases en el consumidor del bus.

## Publicación

1. Construye el evento con nombre estable `{bounded-context}.{accion-en-pasado}`, atributos tipados mínimos y tenant cuando corresponda. Conserva `eventId` al reintentar; no incluyas secretos ni payloads completos innecesarios.
2. Inyecta el puerto de publicación mediante su Symbol. Los handlers de aplicación no importan `OutboxEventPublisherService` de infraestructura.
3. Guarda cambios del agregado y outbox en **la misma transacción y con el mismo contexto**. Crear un outbox sin pasarlo al repositorio transaccional no da atomicidad.
4. Tras el commit, llama `publishNonBlocking(event, persistedOutbox)` o al servicio de aplicación establecido. Esta publicación optimista reduce latencia; el outbox pendiente permite recuperación si el proceso cae o el bus falla.
5. Publicar al bus no significa que los consumidores hayan aplicado sus efectos. Una caída después del envío y antes de marcar el outbox puede duplicar entregas.

Los eventos de seguimiento que deban ser consistentes con un cambio de estado también usan outbox. No hacer I/O remoto dentro de una transacción de DB para intentar obtener atomicidad entre sistemas.

## Consumo y wiring

Ubica handlers en la presentación del BC, con `@EventHandler(EventClass)`, `@Injectable()` y delegación a CommandBus para la orquestación. Registra providers y, en `OnModuleInit`, las clases mediante `EventConsumerRegistry.registerEvents([EventClass])`; no inyectes el consumidor concreto del bus en un BC.

`EventHandlerRegistry.executeHandlers` usa `Promise.allSettled`: permite que todos terminen y **lanza si alguno falla**. Por tanto:

- Propaga errores de efectos no completados. Si capturas para añadir contexto seguro, relanza; capturar y retornar éxito causa ACK aunque el trabajo se haya perdido.
- Retorna sin efecto solo por una condición terminal definida (p. ej. duplicado ya completado). Prueba esa decisión.
- El retry vuelve a ejecutar también handlers que ya tuvieron éxito. Haz cada efecto idempotente mediante clave estable y persistencia atómica con el efecto local; un `Set` en memoria o un precheck seguido de insert no resiste concurrencia/reinicio.
- Para efectos externos, usa una clave de idempotencia soportada por el proveedor o un flujo durable de reconciliación. No marques completado antes de ejecutar un efecto que aún puede fallar.
- No supongas orden global, ni FIFO del bus salvo que el proveedor lo garantice y esté configurado. Valida versión/estado cuando eventos antiguos puedan sobrescribir resultados nuevos.

## Verificación

Usa `nestjs-testing-patterns`; tests en `test/unit/`, contratos en `test/contract/` e integración real de DB en `test/integration/` cuando se pruebe atomicidad/concurrencia.

Casos relevantes: round-trip de serialización preservando identidad/fecha; commit con agregado y outbox; rollback sin publicación; fallo de bus con outbox recuperable; fallo parcial de handlers rechazando el mensaje; entrega duplicada sin repetir efectos; registro de eventos/providers. Un mock de UoW comprueba propagación de contexto, **no** demuestra rollback real.

Toma como referencia de implementación y prueba el `EventHandlerRegistry`, el servicio de outbox de aggregates y el outbox worker del proyecto, con sus specs.
