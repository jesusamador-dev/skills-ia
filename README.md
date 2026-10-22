[![npm version](https://img.shields.io/npm/v/@jesusamador/skills-ai.svg)](https://www.npmjs.com/package/@jesusamador/skills-ai)
[![npm downloads](https://img.shields.io/npm/dt/@jesusamador/skills-ai.svg)](https://www.npmjs.com/package/@jesusamador/skills-ai)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/jesusamador-dev/skills-ia/pulls)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.0.0-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-blue.svg)](https://www.npmjs.com/package/@jesusamador/skills-ai)

# @jesusamador/skills-ai

**Skills y agentes de IA listos para usar en tus proyectos.** Una colección curada de skills y agentes especializados para potenciar tu flujo de desarrollo con asistentes de IA, para backend NestJS y front en React/Next.js.

## Instalación rápida

```bash
# Listar skills y agentes disponibles
npx @jesusamador/skills-ai@latest --list

# Instalar un skill
npx @jesusamador/skills-ai@latest --skill nestjs-clean-architecture

# Instalar un agente
npx @jesusamador/skills-ai@latest --agent tech-lead-architect

# Instalar varios a la vez
npx @jesusamador/skills-ai@latest --skill nestjs-clean-architecture nestjs-testing-patterns gof-design-patterns

# Skills de front
npx @jesusamador/skills-ai@latest --skill react-atomic-design nextjs-performance

# Destino personalizado (default: .claude/)
npx @jesusamador/skills-ai@latest --skill nestjs-clean-architecture --dest .cursor
```

## Qué incluye

| Componente | Descripción | Ejemplos |
|-----------|-------------|----------|
| **Skills** | Referencias de conocimiento con patrones, convenciones y checklists | Clean Architecture, testing, patrones de diseño, troubleshooting, atomic design, rendimiento de front |
| **Agentes** | Roles de IA especializados con expertise de dominio | Arquitecto, ingeniero de tests, code reviewer, ingeniero de refactoring |

Todo el contenido es genérico: las rutas y nombres de los ejemplos son estructura sugerida, y cada skill pide contrastarlos con el código y las instrucciones (`AGENTS.md`/`CLAUDE.md`) de tu proyecto.

## Skills disponibles

### Backend (NestJS)

| Skill | Descripción |
|---|---|
| `nestjs-clean-architecture` | Clean Architecture, DDD y CQRS en NestJS: módulos, dominio, endpoints, ports y DI wiring |
| `nestjs-testing-patterns` | Verificación proporcional: unit tests con Jest, mocks de puertos, fixtures y BDD con Cucumber |
| `nestjs-troubleshooting` | Diagnóstico con evidencia: NestJS, Prisma, Jest/Cucumber, DI, guards y build |
| `prisma-database-patterns` | Schemas, migraciones, queries, aislamiento de tenant, transacciones y concurrencia |
| `event-driven-patterns` | Domain events, Transactional Outbox, consumidores, workers, retries e idempotencia |
| `aws-integration-patterns` | Adapters AWS (S3, SQS, Secrets Manager, SES) vía ports & adapters |
| `code-review-checklists` | Checklists de arquitectura, performance y seguridad multi-tenant |
| `gof-design-patterns` | 22 patrones GoF con guía de selección |
| `docker-ci-infrastructure` | Docker Compose, CI/CD, health checks y configuración de entorno |

### Front (React / Next.js)

| Skill | Descripción |
|---|---|
| `react-atomic-design` | Qué es cada pieza al construir una pantalla (ui, atom, molecule, organism, template o componente de ruta), composición de pantalla, estados y tokens |
| `nextjs-performance` | Rendimiento en Next.js App Router: datos en paralelo en RSC, prefetch, bundle por ruta, drawers diferidos, re-renders y polling |

## Agentes disponibles

| Agente | Rol |
|---|---|
| `tech-lead-architect` | Diseña e implementa capacidades nuevas en NestJS: módulos, dominio, casos de uso, endpoints, ports y DI |
| `senior-test-engineer` | Diseña y ejecuta pruebas de comportamiento, regresión e integración (Jest, BDD/Cucumber) |
| `senior-code-reviewer` | Revisa corrección, arquitectura, seguridad y pruebas con evidencia; no modifica código |
| `senior-refactoring-engineer` | Fixes, refactors, migraciones de schema y modernización de patrones preservando contratos |

## Cómo funciona

El CLI copia los archivos de skills y agentes en tu proyecto:

```
tu-proyecto/
  .claude/                         ← destino por defecto
    skills/
      nestjs-clean-architecture/   ← skill instalado
    agents/
      tech-lead-architect.md       ← agente instalado
```

Para actualizar un skill, simplemente ejecuta el comando de nuevo: sobreescribe los archivos existentes.

Usa `--dest` para instalar en un directorio diferente (p. ej. `.cursor`, `.ai` o cualquier ruta personalizada).

## Opciones

| Flag | Descripción |
|---|---|
| `--list` | Lista todos los skills y agentes disponibles |
| `--skill <nombre> [nombre...]` | Instala uno o más skills |
| `--agent <nombre> [nombre...]` | Instala uno o más agentes |
| `--dest <ruta>` | Directorio destino (default: `.claude`) |
| `--help` | Muestra la ayuda |

## Requisitos

- Node.js >= 22.0.0
- Cero dependencias externas

## Licencia

MIT
