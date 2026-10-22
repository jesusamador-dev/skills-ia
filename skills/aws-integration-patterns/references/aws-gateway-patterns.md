# Gateways AWS

## Contratos y composición

Los ports viven en `domain/ports/gateways/`, sin imports SDK; adapters específicos en `infrastructure/adapters/gateways/`, compartidos en `src/shared/infrastructure/gateways/`. Usa el Symbol del port y el wiring del módulo de gateways del proyecto (p. ej. `src/shared/infrastructure/gateways/gateway.module.ts`); no copies un wiring alternativo de documentación.

Configura mediante `ConfigService`. Sigue constructor/provider del cliente existente, reutilízalo por instancia y cierra recursos propios al terminar. Valida configuración requerida temprano sin registrar credenciales. Para endpoints locales, verifica la implementación y Compose: fake credentials solo en emulador explícito, nunca fallback silencioso en producción.

## Storage

Contrato de ejemplo (localiza el port equivalente en el proyecto, p. ej. `src/shared/domain/ports/gateways/storage.gateway.ts`):

```typescript
export interface StorageGateway {
  download(path: string, bucket: string): Promise<Buffer>;
  upload(path: string, bucket: string, content: Buffer | string): Promise<string>;
  delete(path: string, bucket: string): Promise<void>;
}
```

Revisa el adapter vigente: si sobrescribe objetos (`upsert`) o devuelve URLs públicas, es comportamiento del adapter, no una garantía de privacidad ni una receta para documentos sensibles.

- Deriva bucket/path de recursos autorizados y del namespace del BC; no aceptes un path arbitrario que permita tocar otro tenant. Un prefijo de tenant no reemplaza autorización.
- Define tamaño, MIME/extensión permitidos y overwrite/idempotencia. Un path basado solo en `Date.now()` puede colisionar y no es una clave de idempotencia estable.
- Distingue identificador del objeto de URL pública/firmada. Si se requiere storage privado, verifica soporte/configuración y contrato de acceso; si el port no tiene método de URL firmada, añádelo como decisión explícita.
- Un gateway específico del BC puede delegar en el gateway de storage compartido; crea esa abstracción cuando aporte semántica propia, no por duplicar el mismo API.

## Mensajería

Localiza el adapter y el consumidor activos del bus (token `EVENT_BUS_GATEWAY` o equivalente). Para cambios de flujo lee `event-driven-patterns`.

SQS distingue colas `.fifo`, usa group por agregado y dedup por eventId. Esas propiedades no se trasladan a otros proveedores de colas, y dedup del proveedor no sustituye idempotencia durable del consumidor.

Los casos de uso inyectan `OUTBOX_EVENT_PUBLISHER_PORT` para publicar cambios consistentes tras commit. No existe una excepción genérica de “handler que responde a eventos no necesita outbox”: eventos de seguimiento también necesitan atomicidad si acompañan cambios persistidos.

Cambiar provider requiere revisar el módulo de gateways, el módulo de eventos y el registry de consumidores, además de configuración, semántica de entrega y tests de wiring.

## Secrets Manager

Lee el port de Secrets Manager, su adapter AWS y el provider activo del módulo. `getSecret` retorna `string | null`; `saveSecret` retorna identificador. `deleteSecret`, `invalidateSecretCache` y `clearSecretCache` son opcionales.

El adapter AWS mantiene caché con TTL, retorna null ante secreto inexistente y hace create/update al guardar. Comprueba la política concreta al modificarlo: caché por alias/ARN, rotación e invalidación pueden dejar valores antiguos; nunca añadas fallback a un secreto obsoleto sin contrato explícito.

Construye ids de secreto desde scope autorizado. No registres valor, PEM, tokens, cabeceras o payloads. Permisos IAM se limitan a operaciones/recursos necesarios; `AccessDenied` es fallo, no secreto ausente. Si se guarda un secreto antes de una fila DB que puede fallar, define compensación durable/reconciliación; no asumas que un método opcional de borrado existe o borra inmediatamente.

## Fallos y resiliencia

Traduce errores conocidos según el port usando los errores tipados existentes (`ConfigurationError`, `ExternalServiceError`, `EventPublishingError` según corresponda). No devuelvas `null` ante todo fallo ni sustituyas cada error por `new Error` genérico. Conserva código/causa sanitizada para diagnóstico; no copies mensajes crudos del proveedor al cliente.

Para cada operación remota, acota duración, payload y concurrencia; clasifica errores permanentes/transitorios. Cuenta retries del SDK y aplicación, y considera que un timeout puede ocurrir después del efecto. Reintenta efectos solo con idempotencia del proveedor o reconciliación explícita. No abras transacciones de DB alrededor de llamadas remotas largas.

### Vendors por HTTP (cliente compartido)

El cliente HTTP compartido no conoce el negocio: lanza una excepción propia con `status` (`null` = sin respuesta: plazo vencido, red o circuito abierto), `code` e `isTransient` para clasificar reintentos. El adapter la atrapa y la traduce al error de dominio de su BC; nunca la deja llegar al exception filter. El cuerpo de error es el crudo del vendor: extrae solo los campos que necesitas (código, tipo) y no lo copies a mensajes públicos ni a logs.

El provider es `TRANSIENT`: cada adapter recibe su instancia, con su plazo y su circuito. Por eso no sirve para descargar URLs arbitrarias de terceros —un origen caído abriría el circuito para todos los demás—; ahí se usa una descarga dedicada con sus propias defensas (tamaño, redirecciones, tipo de contenido).

Verifica consumidores con mocks de ports y adapters con mocks de SDK, según [aws-testing-mocks.md](aws-testing-mocks.md). Para cambios de provider/configuración, incluye test de composición y aislamiento del entorno.
