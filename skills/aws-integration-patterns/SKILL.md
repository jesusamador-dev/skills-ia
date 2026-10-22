---
name: aws-integration-patterns
description: Implementar, modificar, probar y depurar adapters AWS de storage, secretos, email y mensajería. Aplicar automáticamente al cambiar gateways externos, su configuración o credenciales.
---

# AWS Integration Patterns

Patrones de integración con servicios externos para proyectos NestJS. Todos los servicios (AWS o no) se acceden exclusivamente a través de **gateway ports** (interfaces en el dominio) implementados como **adaptadores de infraestructura**. Las rutas y clases citadas son una estructura sugerida; el patrón es portable a cualquier proyecto.

Aplicación automática conforme a las instrucciones del proyecto (`AGENTS.md`/`CLAUDE.md`). Lee solo las referencias del área afectada y contrasta las firmas/configuración con el código vigente; los ejemplos no autorizan operaciones externas.

## When to Use

- Crear un nuevo gateway que se conecte a un servicio AWS o de storage
- Entender cómo funciona un adaptador existente (storage, SQS, Secrets Manager, SES)
- Configurar el emulador AWS local para desarrollo
- Mockear gateways en tests
- Depurar problemas de conectividad o permisos AWS

## Reference Guide

| Topic                       | Reference                            | Load When                                                      |
| --------------------------- | ------------------------------------ | -------------------------------------------------------------- |
| Gateway ports y adaptadores | `references/aws-gateway-patterns.md` | Creando o modificando gateways (storage, SQS, Secrets Manager) |
| Testing y mocks             | `references/aws-testing-mocks.md`    | Escribiendo tests para handlers/services que usan gateways     |

## Quick Reference

### Services Used (estructura sugerida)

| Service             | Port (Domain)          | Adapter (Infrastructure)  | Token                    |
| ------------------- | ---------------------- | ------------------------- | ------------------------ |
| Storage (S3)        | `StorageGateway`       | `AwsS3StorageGateway`     | `STORAGE_GATEWAY`        |
| Event bus (publish) | `EventBusGateway`      | `AwsSqsEventBusGateway`   | `EVENT_BUS_GATEWAY`      |
| Secrets Manager     | `SecretManagerGateway` | `AwsSecretsManagerGateway` | `SECRET_MANAGER_GATEWAY` |
| SES (email)         | `EmailSenderGateway`   | `AwsSesEmailGateway`      | `EMAIL_SENDER_GATEWAY`   |

Un proveedor alternativo (otro storage, otra cola, otro gestor de secretos) sigue el mismo patrón ports & adapters: solo cambia el adapter y el wiring del módulo de gateways.

**Event bus**: el token `EVENT_BUS_GATEWAY` se cablea a un único adapter y el consumidor correspondiente se registra en el módulo de eventos. Para cambiar de provider, actualiza el wiring del módulo de gateways, el módulo de eventos y el registry de consumidores como una decisión de código revisada.

### Key Configuration Variables (ejemplo)

| Variable              | Used For                                                       |
| --------------------- | -------------------------------------------------------------- |
| `aws.region`          | All AWS clients                                                |
| `eventBus.queueName`  | Cola principal del bus de eventos                              |
| `eventBus.dlqName`    | Cola dead-letter                                               |
| `eventBus.maxRetries` | Reintentos antes de mover a dead-letter                        |
| `storageProvider.*`   | Endpoint y credenciales del storage, si no es un cliente AWS   |
| `api.env`             | `'local'` activa el emulador AWS local                         |

### Key Files (estructura sugerida)

| File                                                       | Purpose                                         |
| ---------------------------------------------------------- | ----------------------------------------------- |
| `src/shared/domain/ports/gateways/storage.gateway.ts`      | Storage port                                    |
| `src/shared/domain/ports/gateways/event-bus.gateway.ts`    | Event bus publish port                          |
| `src/shared/domain/ports/gateways/secret-manager.gateway.ts` | Secrets Manager port                          |
| `src/shared/infrastructure/gateways/*-storage.gateway.ts`  | Storage adapter                                 |
| `src/shared/infrastructure/gateways/*-event-bus.gateway.ts` | Event bus adapter                              |
| `src/shared/infrastructure/gateways/event-publishing.error.ts` | `EventPublishingError`, compartido entre adapters de event bus |
| `src/shared/infrastructure/gateways/aws-secret-manager.gateway.ts` | Secrets Manager adapter                 |
| `src/shared/infrastructure/gateways/gateway.module.ts`     | Shared gateway DI wiring                        |

### Local Development (emulador AWS)

Los adapters AWS pueden detectar `api.env === 'local'` y apuntar al emulador AWS local (p. ej. LocalStack):

- SQS: deriva el `endpoint` del protocolo y host de la URL de la cola, con credenciales falsas `test/test`.
- Secrets Manager: endpoint `http://localhost:4566`, fake credentials.

Un storage no AWS no usa el emulador; se configura vía `storageProvider.*`.

### Rules

1. Sigue la composición del adapter existente: constructor o provider inyectado para clientes SDK; evita crear clientes por petición y cierra los recursos que poseas
2. Traduce fallos conocidos al contrato tipado; conserva causalidad segura, sin exponer secretos ni mensajes crudos. `null` solo cuando el port lo define, no para ocultar fallos
3. Adapters use `ConfigService` to read configuration — never `process.env` directly
4. Gateway ports live in `domain/ports/gateways/` — adapters in `infrastructure/adapters/gateways/`
5. Shared gateways (storage, SQS, Secrets Manager) live in `src/shared/infrastructure/gateways/` (o el equivalente del proyecto)
6. Module-specific gateways live in `src/{module}/infrastructure/adapters/gateways/`
7. HTTP directo a un vendor sin SDK oficial va por el cliente HTTP compartido del proyecto (p. ej. axios + circuit breaker en `src/shared/infrastructure/remote-client/`), no por `fetch` suelto. El adapter declara su `timeout` en el constructor y traduce la excepción del cliente —error de infraestructura, no de dominio— al error tipado de su BC. Con SDK oficial del vendor, usa el SDK

Para cambios externos, define timeout, retries clasificados/idempotencia y límites de payload/concurrencia. Storage privado y secretos requieren scope autorizado; generar una URL pública no prueba que sea apropiada para datos sensibles. La implementación de SDK se verifica en tests del adapter mockeando el SDK; los consumidores mockean el port.
