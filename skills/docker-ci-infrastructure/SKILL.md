---
name: docker-ci-infrastructure
description: Patrones de infraestructura, Docker, CI/CD y deployment para proyectos NestJS. Docker Compose, variables de entorno, health checks, CI pipeline y configuración de servicios. Usar cuando se trabaje con Docker, deployment, configuración de entornos o CI/CD.
---

# Docker & CI Infrastructure

Patrones de infraestructura y deployment para proyectos NestJS.

## When to Use

- Configurar o modificar Docker Compose
- Trabajar con variables de entorno
- Configurar CI/CD pipeline
- Agregar health checks o readiness probes
- Troubleshooting de servicios (PostgreSQL, Redis, LocalStack)
- Configurar nuevos servicios AWS en desarrollo local

## Quick Reference

### Docker Commands

```bash
docker compose up -d                 # Start containers (detached)
docker compose watch                 # Start en watch mode
docker compose stop                  # Stop containers
docker compose down                  # Shut down + remove
docker compose restart               # Restart
docker compose logs -f               # Ver logs
docker compose exec app sh           # Shell en container
docker compose down -v && docker compose up -d   # Clean + restart desde cero
docker compose build --no-cache      # Rebuild sin cache
```

### Environment Files

```
env/
├── .env.mock          # Template con valores de ejemplo (committed)
├── .env.local         # Copia local para desarrollo (gitignored)
└── .env.test          # Variables para tests (committed)
```

**Setup**: `cp env/.env.mock env/.env.local` (o el script de setup del proyecto)

### Health Check

```
GET /health
```

Verifica: base de datos, cache y dependencias críticas del servicio (p. ej. catálogos cargados).

### CI/CD Pipeline

```
Lint (ESLint/Prettier) → TypeCheck (tsc) → Test (Jest/Cucumber) → Build (NestJS/Docker)
```

```bash
# Scripts típicos de package.json (ajustar al proyecto)
npm run lint             # Lint check
npx tsc --noEmit         # TypeScript check
npm run test             # Unit tests
npm run test:e2e         # E2E / BDD tests
npm run build            # Production build
```

## Deep Dive (References)

| Topic                                                | File                                   |
| ---------------------------------------------------- | -------------------------------------- |
| Service architecture, env variables, CI/CD detail    | `references/environment-setup.md`      |
| PostgreSQL, Redis, LocalStack y sidecars troubleshooting | `references/docker-troubleshooting.md` |
