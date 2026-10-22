# Workers, concurrencia y retry

## Elegir el mecanismo existente

Lee el outbox worker del proyecto (p. ej. `src/shared/infrastructure/events/outbox-worker.service.ts`) para recuperación del outbox y el consumidor del bus para consumo, visibility timeout y dead-letter. La frecuencia y política reales viven en esos archivos; no copies intervalos a un worker nuevo sin relacionarlos con el tiempo de recuperación requerido.

- `isProcessing` evita solapamiento **dentro de un proceso**; no excluye otras réplicas.
- Leer pendientes y luego `markAsProcessing()`/`update()` tampoco constituye un claim atómico.
- Para exclusión distribuida, reutiliza el mecanismo del BC: lock transaccional, claim condicional con ownership/lease o consulta con locking. Lee el servicio de locks del proyecto (p. ej. advisory locks de Postgres) antes de usarlo; el lock de cron no equivale al lock de una transacción de negocio.
- Un lease debe poder recuperarse tras un crash y su finalización debe verificar ownership vigente. Si el trabajo supera la visibilidad, puede ejecutarse dos veces: ajustar/renovar visibilidad no reemplaza idempotencia.
- Procesa lotes limitados con concurrencia acotada. En shutdown, deja de reclamar trabajo, finaliza o libera el trabajo en curso según su lease y cierra recursos.
- Borra/ACK solo tras completar los efectos. Mover a DLQ y retirar de la cola original debe ser atómico o recuperable; no pierdas el original si falla el envío a DLQ.

## RetryService

Contrato de ejemplo (localiza el servicio equivalente, p. ej. `src/shared/domain/services/retry.service.ts`): `RetryService.withRetry` acepta `maxAttempts`, `initialDelayMs`, `maxDelayMs`, `backoffMultiplier`, `logger`, `operationName` e `isRetryable`. Retorna `{success, data?, error?, attempts}`.

- El valor predeterminado reintenta **todos** los errores; define `isRetryable` para cada operación. Prefiere códigos tipados del proveedor; `isRetryableError` es una heurística por texto, no una clasificación contractual.
- Reintenta únicamente fallos transitorios y operaciones idempotentes o reconciliables. Un timeout puede significar que el proveedor sí aplicó el efecto.
- Acota intentos, duración por llamada y duración total. Cuenta retries del SDK y del worker para evitar multiplicarlos inadvertidamente.
- El helper actual no implementa jitter ni cancelación por sí mismo. Si hacen falta, impleméntalos en el alcance acordado; no pases opciones inexistentes.
- Evalúa `result.success`, no la truthiness de `result.data`: `0`, `false` y `undefined` pueden ser resultados válidos.
- Tras agotar intentos, conserva estado de fallo recuperable/DLQ y contexto operativo seguro. Un log por sí solo no es recuperación.

## Verificación

Prueba retry transitorio vs permanente, intentos máximos y recuperación después de crash. Controla el tiempo con fake timers y restaura timers/spies al finalizar. Para claims o locks, usa dos clientes/transacciones reales en `test/integration/`; los mocks no prueban exclusión entre réplicas. Comprueba también el caso de procesamiento duplicado mientras el primer consumidor sigue activo.
