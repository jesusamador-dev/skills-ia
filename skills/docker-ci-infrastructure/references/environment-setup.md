# Environment & Services Setup

Configuración de entorno y servicios para desarrollo local.

## Environment Files

```
env/
├── .env.mock          # Template con valores de ejemplo (committed)
├── .env.local         # Copia local para desarrollo (gitignored)
└── .env.test          # Variables para tests (committed)
```

**Setup**: `task setup:env` copia `.env.mock` → `.env.local`

## Key Environment Variables

| Variable                  | Purpose                   | Example                                    |
| ------------------------- | ------------------------- | ------------------------------------------ |
| `DATABASE_URL`            | PostgreSQL connection     | `postgresql://user:pass@localhost:5432/db` |
| `REDIS_URL`               | Redis connection          | `redis://localhost:6379`                   |
| `AWS_ENDPOINT`            | LocalStack URL (dev)      | `http://localhost:4566`                    |
| `AWS_REGION`              | AWS region                | `us-east-1`                                |
| `S3_BUCKET_CFDIS`         | Bucket para XMLs          | `lummy-cfdis`                              |
| `SQS_QUEUE_EVENTS`        | Cola de domain events     | `lummy-events`                             |
| `COGNITO_USER_POOL_ID`    | Cognito pool              | `us-east-1_xxxxx`                          |
| `STRIPE_SECRET_KEY`       | Stripe API key            | `sk_test_...`                              |
| `STRIPE_WEBHOOK_SECRET`   | Stripe webhook signing    | `whsec_...`                                |
| `PAC_URL`                 | SW SmartWeb SOAP endpoint | `https://services.test.sw.com.mx/`         |
| `INTERNAL_REQUEST_SECRET` | Secret para OriginGuard   | (random string)                            |

## Service Architecture (Local)

```
┌─────────────────────────────────────────────────┐
│                Docker Compose                    │
│                                                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │
│  │PostgreSQL│  │  Redis   │  │  LocalStack  │  │
│  │  :5432   │  │  :6379   │  │  :4566       │  │
│  └──────────┘  └──────────┘  │  (S3 + SQS)  │  │
│                               └──────────────┘  │
└─────────────────────────────────────────────────┘
         ↑              ↑              ↑
         └──────────────┴──────────────┘
                        │
              ┌─────────────────┐
              │   NestJS App    │
              │   :3000         │
              │                 │
              │  Saxon Sidecar  │
              │  (Java process) │
              └─────────────────┘
```

## CI/CD Pipeline

```
┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│  Lint    │ →  │TypeCheck │ →  │  Test    │ →  │  Build   │
│ ESLint   │    │   tsc    │    │  Jest    │    │  NestJS  │
│ Prettier │    │          │    │ Cucumber │    │  Docker  │
└──────────┘    └──────────┘    └──────────┘    └──────────┘
```

CI Commands:

```bash
task lint:default        # Lint check
task typecheck           # TypeScript check
task test:default        # Unit tests
task test:bdd            # BDD tests
task ci:build            # Production build
```

## Health Check

```
GET /health
```

Verifica: PostgreSQL, Redis, SAT catalogs cargados.
