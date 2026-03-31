# Docker & Services Troubleshooting

Guía de troubleshooting para servicios de infraestructura local.

## PostgreSQL no conecta

```bash
task docker:logs          # Verificar que container está up
task docker:restart       # Reiniciar containers
```

Causas comunes:

- Container no está corriendo → `task docker:start`
- Puerto 5432 ocupado por PostgreSQL local → `lsof -ti :5432 | xargs kill`
- DATABASE_URL mal configurada → verificar `env/.env.local`

## Prisma Client desactualizado

```bash
task db:generate          # Regenerar client
```

Síntomas: tipos no matchean con schema, campos nuevos no aparecen en autocompletado.

## LocalStack no responde

```bash
task docker:restart       # Reiniciar
curl http://localhost:4566/_localstack/health  # Verificar health
```

### Crear recursos manualmente

```bash
# Crear bucket S3
aws --endpoint-url=http://localhost:4566 s3 mb s3://lummy-cfdis

# Crear cola SQS
aws --endpoint-url=http://localhost:4566 sqs create-queue --queue-name lummy-events

# Listar recursos
aws --endpoint-url=http://localhost:4566 s3 ls
aws --endpoint-url=http://localhost:4566 sqs list-queues
```

## Puerto ocupado

```bash
lsof -ti :3000 | xargs kill  # Matar proceso en puerto 3000
lsof -ti :5432 | xargs kill  # Matar proceso en puerto 5432
lsof -ti :6379 | xargs kill  # Matar proceso en puerto 6379
```

## Saxon/Java no funciona

```bash
task build:java           # Rebuild Java sidecar
java -version             # Verificar Java instalado
```

Síntomas: timbrado/XML generation falla, errores de process spawn.

## Redis no conecta

```bash
task docker:logs          # Verificar logs de Redis
redis-cli ping            # Debería responder PONG
```

Causas comunes:

- Container no está corriendo
- Puerto 6379 ocupado por Redis local
- REDIS_URL mal configurada

## Reset completo

Cuando nada funciona:

```bash
task docker:fresh-start   # Clean + restart desde cero
task db:reset             # Reset DB + seed
task db:generate          # Regenerar Prisma Client
```
