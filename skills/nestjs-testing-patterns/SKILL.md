---
name: nestjs-testing-patterns
description: Seleccionar y ejecutar verificación proporcional para cambios de comportamiento, bugs y contratos NestJS; escribir tests, mocks, fixtures y BDD. Aplicar automáticamente durante desarrollo y revisión, aunque el usuario no pida tests explícitamente.
---

# NestJS Testing Patterns

Patrones de testing para proyectos NestJS. Jest 30 + Cucumber BDD.

Aplicación automática conforme a las instrucciones del proyecto (`AGENTS.md`/`CLAUDE.md`, si existen). Lee solo las referencias del área afectada y contrasta las firmas/configuración con el código vigente; los ejemplos no autorizan operaciones externas.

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
3. Usa mocks tipados con los métodos ejercitados por el test; crea una factory completa solo cuando el contrato o varios tests lo justifiquen
4. Crea mocks nuevos por test o limpia llamadas; restaura spies/timers y cierra módulos/recursos. `clearAllMocks` no restaura implementaciones ni cierra conexiones
5. No real HTTP/DB calls in unit tests

### Test File Locations (estructura sugerida)

| Test Type   | Location                       | Suffix                 |
| ----------- | ------------------------------ | ---------------------- |
| Unit test   | `test/unit/{mirror-src-path}/` | `.spec.ts`             |
| Integration | `test/integration/{bc}/`       | `.integration.spec.ts` |
| Contract    | `test/contract/{capacidad}/`   | `.contract.spec.ts`    |
| BDD feature | `test/bdd/features/{bc}/`      | `.feature`             |
| BDD steps   | `test/bdd/steps/{bc}/`         | `.steps.ts`            |
| Mocks       | junto al test que los usa      | `.mock.ts`             |

`{bc}` es el bounded context (p. ej. `orders`, `products`…), no el nivel de test. Opcionalmente,
`test/bdd/features/domain/` puede agrupar features `@unit` de dominio puro.

Comprueba que los `roots`/`testRegex` de Jest cubran la carpeta y el sufijo elegidos: un
`.e2e-spec.ts` fuera de ellos no lo ejecutaría ningún comando de test. Los `.mock.ts` viven junto al
test que los consume; no hace falta una carpeta de builders aparte.

**IMPORTANTE**: Con esta estructura, los unit tests no van en `src/`: van en `test/unit/` con la misma estructura de directorios que `src/` (si el proyecto prefiere tests junto al código, respeta su convención). Imports de producción usan los aliases de tsconfig (p. ej. `@/`); helpers de tests pueden usar rutas relativas correctas.

### Verificación según riesgo

- Reglas y transiciones nuevas: casos válidos, límites e invariantes; bug: regresión que falle por el defecto y pase con el arreglo.
- Endpoints/seguridad: petición HTTP con app Fastify, pipes y guards efectivos. Invocar el método del controller no prueba auth, validación ni serialización.
- Persistencia/concurrencia: integración con DB real para constraints, tenant, rollback y carreras. Un mock de repositorio no prueba SQL ni atomicidad.
- Eventos/servicios externos: duplicados, fallo parcial, retry agotado y ausencia de efectos no autorizados.
- Refactor con comportamiento estable: reutiliza cobertura existente; añade caracterización solo ante riesgo no cubierto. No generes tests de getters, texto o estructura por cuota.

Usa el comando de test del proyecto (script de `package.json`, Taskfile…; p. ej. `npx jest <ruta>`) y verifica número y nombres de tests realmente ejecutados: algunos runners pasan con cero tests. Verifica si el lint cubre `test/`; un lint exitoso no acredita la calidad de tests. Ejecuta typecheck y revisa código/pruebas; reporta fallos previos por separado sin desactivar checks.

### Key Reference Files

| File                        | Purpose                |
| --------------------------- | ---------------------- |
| `test/bdd/support/world.ts` | Cucumber World context (si existe) |
| `cucumber.js`               | Cucumber config        |
