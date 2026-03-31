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
task docker:start              # Start containers (detached)
task docker:dev                # Start en watch mode
task docker:stop               # Stop containers
task docker:down               # Shut down + remove
task docker:restart            # Restart
task docker:logs               # Ver logs
task docker:attach             # Bash en container
task docker:fresh-start        # Clean + restart desde cero
task docker:build:no-cache     # Rebuild sin cache
```

### Environment Files

```
env/
├── .env.mock          # Template con valores de ejemplo (committed)
├── .env.local         # Copia local para desarrollo (gitignored)
└── .env.test          # Variables para tests (committed)
```

**Setup**: `task setup:env` copia `.env.mock` → `.env.local`

### Health Check

```
GET /health
```

Verifica: PostgreSQL, Redis, SAT catalogs cargados.

### CI/CD Pipeline

```
Lint (ESLint/Prettier) → TypeCheck (tsc) → Test (Jest/Cucumber) → Build (NestJS/Docker)
```

```bash
task lint:default        # Lint check
task typecheck           # TypeScript check
task test:default        # Unit tests
task test:bdd            # BDD tests
task ci:build            # Production build
```

## Deep Dive (References)

| Topic                                                | File                                   |
| ---------------------------------------------------- | -------------------------------------- |
| Service architecture, env variables, CI/CD detail    | `references/environment-setup.md`      |
| PostgreSQL, Redis, LocalStack, Saxon troubleshooting | `references/docker-troubleshooting.md` |
