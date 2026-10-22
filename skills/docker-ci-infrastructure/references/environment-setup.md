# Environment & Services Setup

Configuración de entorno y servicios para desarrollo local.

## Environment Files

```
env/
├── .env.mock          # Template con valores de ejemplo (committed)
├── .env.local         # Copia local para desarrollo (gitignored)
└── .env.test          # Variables para tests (committed)
```

**Setup**: `cp env/.env.mock env/.env.local` (o el script de setup del proyecto)

## Key Environment Variables

| Variable                  | Purpose                   | Example                                    |
| ------------------------- | ------------------------- | ------------------------------------------ |
| `DATABASE_URL`            | PostgreSQL connection     | `postgresql://user:pass@localhost:5432/db` |
| `REDIS_URL`               | Redis connection          | `redis://localhost:6379`                   |
| `AWS_ENDPOINT`            | LocalStack URL (dev)      | `http://localhost:4566`                    |
| `AWS_REGION`              | AWS region                | `us-east-1`                                |
| `S3_BUCKET_FILES`         | Bucket para archivos      | `app-files`                                |
| `SQS_QUEUE_EVENTS`        | Cola de domain events     | `app-events`                               |
| `AUTH_ISSUER_URL`         | Proveedor de identidad    | `https://idp.example.com/`                 |
| `PAYMENT_PROVIDER_API_KEY` | API key del proveedor externo | `sk_test_...`                         |
| `PAYMENT_WEBHOOK_SECRET`  | Firma de webhooks entrantes | (random string)                          |
| `EXTERNAL_API_URL`        | Endpoint de API de terceros | `https://sandbox.provider.example/`      |
| `INTERNAL_REQUEST_SECRET` | Secret para validar llamadas internas | (random string)                |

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
              │ Sidecar (opc.)  │
              │ proceso aparte  │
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

CI Commands (scripts típicos de package.json, ajustar al proyecto):

```bash
npm run lint             # Lint check
npx tsc --noEmit         # TypeScript check
npm run test             # Unit tests
npm run test:e2e         # E2E / BDD tests
npm run build            # Production build
```

## Health Check

```
GET /health
```

Verifica: base de datos, cache y dependencias críticas del servicio (p. ej. catálogos cargados).
