# Tests de gateways

## Consumidores del port

Handlers y servicios de aplicación mockean el gateway por su Symbol, con métodos tipados que ejercita el caso de uso. No usan credenciales ni red real.

```typescript
import {StorageGateway} from '@shared/domain/ports/gateways/storage.gateway';

const storage: jest.Mocked<StorageGateway> = {
  upload: jest.fn(),
  download: jest.fn(),
  delete: jest.fn(),
};
```

Configura éxito/fallo por test. Comprueba paths/buckets y scope derivados de contexto autorizado, resultado observable, y ausencia de efectos cuando se rechaza la operación. No inventes datos completos si basta un `Pick<Port, 'method'>` en un provider de test.

Para outbox mockea `OutboxEventPublisherPort` mediante `OUTBOX_EVENT_PUBLISHER_PORT`, no la clase de infraestructura. Crea un `OutboxEvent` real con la factory del dominio; verifica persistencia transaccional antes de publicar. Fallo del bus se prueba en el publisher/worker, no fingiendo un rechazo en un mock que el handler nunca llama.

## Adapter bajo prueba

Aquí sí corresponde mockear SDK/cliente HTTP y ejecutar el adapter real: de lo contrario no se verifica traducción de comandos/respuestas/errores. No es un último recurso. Comprueba configuración, ausencia de secreto, permisos denegados, respuesta inválida, timeout y retries clasificados según el contrato. Verifica que logs y errores públicos no contengan tokens, secretos o cuerpos completos.

Toma como referencia los specs existentes del módulo de gateways y de los adapters de secretos. Consulta el port real de Secrets Manager: eliminación e invalidación de caché son opcionales; no conviertas un método opcional ausente en éxito supuesto.

## Integración

Las pruebas reales viven en `test/integration/`, con `jest.integration.config.ts`; no en `src/`. Si el proyecto usa Testcontainers u otra infraestructura efímera, reutilízala. Si se necesita un emulador AWS, configura endpoint y credenciales ficticias de forma explícita, recursos únicos y cleanup; confirma que existe esa infraestructura en vez de asumir que Docker Compose la inicia.

Prueba round-trip/contrato del servicio y limpieza de clientes, pools, timers y módulos. Mantén las pruebas de red fuera de unit tests y no apuntes por defecto a cuentas productivas. Si el proyecto usa Cucumber, este no proporciona `jest.fn` global: usa fakes tipados cuando el test corra bajo Cucumber.
