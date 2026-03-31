---
name: nestjs-testing-patterns
description: Patrones de testing para proyectos NestJS. Unit tests con Jest, mocks de puertos DI, tests de entidades/VOs, controller tests, repository tests y BDD con Cucumber. Usar cuando se generan tests, mocks, builders o fixtures.
---

# NestJS Testing Patterns

Patrones de testing para proyectos NestJS. Jest 30 + Cucumber BDD.

## When to Use

- Generar unit tests para command/query handlers
- Crear tests de entidades o value objects
- Testear controllers
- Crear mocks de repositorios o gateways
- Escribir tests BDD (Cucumber features + step definitions)
- Crear builders o fixtures de test

## Reference Guide

| Topic                    | Reference                     | Load When                                   |
| ------------------------ | ----------------------------- | ------------------------------------------- |
| Unit tests para handlers | `references/handler-tests.md` | Testing command/query handlers              |
| Tests de dominio         | `references/domain-tests.md`  | Testing entities, VOs, domain services      |
| BDD con Cucumber         | `references/bdd-patterns.md`  | Writing .feature files and step definitions |

## Quick Reference

### Mocking Rules

1. Mock at the port boundary (repository/gateway interfaces)
2. Use Symbol tokens for DI: `{ provide: TOKEN, useValue: mockImpl }`
3. Mock ALL interface methods even if unused
4. `afterEach(() => jest.clearAllMocks())`
5. No real HTTP/DB calls in unit tests

### Test File Locations

| Test Type   | Location                       | Suffix         |
| ----------- | ------------------------------ | -------------- |
| Unit test   | `test/unit/{mirror-src-path}/` | `.spec.ts`     |
| E2E test    | `test/`                        | `.e2e-spec.ts` |
| BDD feature | `test/bdd/features/domain/`    | `.feature`     |
| BDD steps   | `test/bdd/steps/domain/`       | `.steps.ts`    |
| Builders    | `test/bdd/support/builders/`   | `.builder.ts`  |
| Mocks       | `test/bdd/support/mocks/`      | `.mock.ts`     |

**IMPORTANTE**: Los unit tests NUNCA van en `src/`. Van en `test/unit/` con la misma estructura de directorios que `src/`. Todos los imports usan `@/` path aliases.

### Test Priority

1. Domain entities & value objects (MUST)
2. Command/Query handlers (MUST)
3. Domain errors (SHOULD)
4. Repository mapToDomain (SHOULD)
5. Controllers (NICE)
6. BDD for complex rules (NICE)

### Key Reference Files

| File                                                          | Purpose                |
| ------------------------------------------------------------- | ---------------------- |
| `test/unit/app.spec.ts`                                       | App setup test pattern |
| `test/bdd/features/domain/payment-method-combination.feature` | BDD feature            |
| `test/bdd/steps/domain/income-validator.steps.ts`             | Step definitions       |
| `test/bdd/support/world.ts`                                   | Cucumber World context |
| `test/bdd/support/builders/invoice-data.builder.ts`           | Fluent builder         |
| `test/bdd/support/mocks/sat-catalog-gateway.mock.ts`          | Mock gateway           |
| `test/jest-e2e.json`                                          | E2E config             |
| `cucumber.js`                                                 | Cucumber config        |
