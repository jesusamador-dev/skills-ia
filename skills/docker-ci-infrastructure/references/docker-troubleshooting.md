# Docker & Services Troubleshooting

Guía de troubleshooting para servicios de infraestructura local.

## PostgreSQL no conecta

```bash
docker compose ps         # Verificar que container está up
docker compose restart    # Reiniciar containers
```

Causas comunes:

- Container no está corriendo → `docker compose up -d`
- Puerto 5432 ocupado por PostgreSQL local → `lsof -ti :5432 | xargs kill`
- DATABASE_URL mal configurada → verificar `env/.env.local`

## Prisma Client desactualizado

```bash
npx prisma generate     # Regenerar client
```

Síntomas: tipos no matchean con schema, campos nuevos no aparecen en autocompletado.

## LocalStack no responde

```bash
docker compose restart localstack   # Reiniciar
curl http://localhost:4566/_localstack/health  # Verificar health
```

### Crear recursos manualmente

```bash
# Crear bucket S3
aws --endpoint-url=http://localhost:4566 s3 mb s3://app-files

# Crear cola SQS
aws --endpoint-url=http://localhost:4566 sqs create-queue --queue-name app-events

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

## Sidecar (p. ej. Java) no funciona

```bash
docker compose build sidecar   # Rebuild del sidecar
java -version                  # Verificar runtime instalado (si corre fuera de Docker)
```

Síntomas: la generación o transformación delegada al sidecar falla, errores de process spawn.

## Redis no conecta

```bash
docker compose logs redis # Verificar logs de Redis
redis-cli ping            # Debería responder PONG
```

Causas comunes:

- Container no está corriendo
- Puerto 6379 ocupado por Redis local
- REDIS_URL mal configurada

## Reset completo

Cuando nada funciona:

```bash
docker compose down -v && docker compose up -d   # Clean + restart desde cero
npx prisma migrate reset  # Reset DB + seed
npx prisma generate       # Regenerar Prisma Client
```
