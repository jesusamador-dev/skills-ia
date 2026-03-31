---
name: aws-integration-patterns
description: Patrones de integración con servicios AWS (S3, SQS, Secrets Manager, Cognito) siguiendo ports & adapters. Usar cuando se implementen gateways de servicios AWS, se configuren nuevos buckets o colas, o se necesite entender cómo los adaptadores existentes interactúan con AWS SDK v3.
---

# AWS Integration Patterns

Patrones de integración con AWS para proyectos NestJS. Todos los servicios AWS se acceden exclusivamente a través de **gateway ports** (interfaces en el dominio) implementados como **adaptadores de infraestructura**.

## When to Use

- Crear un nuevo gateway que se conecte a un servicio AWS
- Entender cómo funciona un adaptador existente (S3, SQS, Secrets Manager, Cognito)
- Configurar LocalStack para desarrollo local
- Mockear servicios AWS en tests
- Depurar problemas de conectividad o permisos AWS

## Reference Guide

| Topic                           | Reference                            | Load When                                                              |
| ------------------------------- | ------------------------------------ | ---------------------------------------------------------------------- |
| Gateway ports y adaptadores AWS | `references/aws-gateway-patterns.md` | Creando o modificando gateways AWS (S3, SQS, Secrets Manager, Cognito) |
| Testing y mocks AWS             | `references/aws-testing-mocks.md`    | Escribiendo tests para handlers/services que usan gateways AWS         |

## Quick Reference

### AWS Services Used

| Service         | Port (Domain)             | Adapter (Infrastructure)   | Token                    |
| --------------- | ------------------------- | -------------------------- | ------------------------ |
| S3              | `StorageGateway`          | `S3StorageGateway`         | `STORAGE_GATEWAY`        |
| SQS (publish)   | `EventBusGateway`         | `AwsSqsEventBusGateway`    | `EVENT_BUS_GATEWAY`      |
| Secrets Manager | `SecretManagerGateway`    | `AwsSecretsManagerGateway` | `SECRET_MANAGER_GATEWAY` |
| Cognito         | `IdentityProviderGateway` | `CognitoIdentityProvider`  | (class reference)        |
| S3 (CSD certs)  | `CsdStorageGateway`       | `S3CsdStorageGateway`      | `CSD_STORAGE_GATEWAY`    |

### Key Configuration Variables

| Variable                | Used For                          |
| ----------------------- | --------------------------------- |
| `aws.region`            | All AWS clients                   |
| `aws.sqsQueueUrl`       | SQS publish + consume             |
| `AWS_S3_REGION`         | S3 client region                  |
| `aws.cognitoUserPoolId` | Cognito user management           |
| `aws.cognitoDomain`     | Cognito OAuth token endpoint      |
| `api.env`               | `'local'` enables LocalStack mode |
| `buckets.cfdi`          | CFDI XML/PDF bucket name          |

### Key Files

| File                                                                             | Purpose                  |
| -------------------------------------------------------------------------------- | ------------------------ |
| `src/shared/domain/ports/gateways/storage.gateway.ts`                            | S3 port                  |
| `src/shared/domain/ports/gateways/event-bus.gateway.ts`                          | SQS publish port         |
| `src/shared/domain/ports/gateways/secret-manager.gateway.ts`                     | Secrets Manager port     |
| `src/shared/infrastructure/gateways/s3-storage.gateway.ts`                       | S3 adapter               |
| `src/shared/infrastructure/gateways/aws-sqs-event-bus.gateway.ts`                | SQS adapter              |
| `src/shared/infrastructure/gateways/aws-secret-manager.gateway.ts`               | Secrets Manager adapter  |
| `src/shared/infrastructure/gateways/gateway.module.ts`                           | Shared gateway DI wiring |
| `src/auth/infrastructure/adapters/gateways/cognito-identity-provider.gateway.ts` | Cognito adapter          |
| `src/organizations/infrastructure/adapters/gateways/s3-csd-storage.gateway.ts`   | CSD cert S3 adapter      |

### LocalStack (Local Development)

All gateways detect `api.env === 'local'` and switch to LocalStack:

- S3: endpoint `http://localhost:4566`, `forcePathStyle: true`
- SQS: `useQueueUrlAsEndpoint: true`, fake credentials `test/test`
- Secrets Manager: endpoint `http://localhost:4566`, fake credentials

### Rules

1. AWS SDK clients are instantiated in the **constructor** of the adapter — never as module-level singletons
2. All gateways throw with descriptive Spanish error messages on failure
3. Adapters use `ConfigService` to read configuration — never `process.env` directly
4. Gateway ports live in `domain/ports/gateways/` — adapters in `infrastructure/adapters/gateways/`
5. Shared AWS gateways (S3, SQS, Secrets Manager) live in `src/shared/infrastructure/gateways/`
6. Module-specific gateways live in `src/{module}/infrastructure/adapters/gateways/`
