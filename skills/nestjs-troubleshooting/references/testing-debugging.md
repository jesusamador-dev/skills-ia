# Testing Debugging

Stack: Jest 30 + ts-jest, @nestjs/testing, @cucumber/cucumber (BDD).

---

## Jest — índice rápido (genéricos, una línea c/u)

- **"Cannot find module '@/...'"** → los path aliases de tsconfig necesitan su espejo en `moduleNameMapper` de la config de Jest del proyecto (`jest.config.ts`). En BDD lo resuelve `tsconfig-paths/register` en `cucumber.js`.
- **"Unexpected token" / transform error** → el `transform` no cubre el archivo, o un paquete ESM en node_modules necesita `transformIgnorePatterns`.
- **Timeout 5000ms** → operación que no resuelve o conexión real en unit test; mockear el puerto (ver skill `nestjs-testing-patterns`).
- **Mock no se resetea** → `jest.clearAllMocks()` en `afterEach` (clear = calls; reset = también implementación; restore = solo spies).
- **`rejects.toThrow` sin `await`** → el test pasa aunque falle; siempre `await expect(...).rejects.toThrow(...)`.
- **Debug de un test puntual** → `--testPathPatterns="<nombre>" --verbose --runInBand` (en serie, útil para leaks de estado entre tests).

---

## NestJS TestingModule

### Override de Provider: usar el Symbol, no la clase/interface

```typescript
// Mal
.overrideProvider(MyEntityRepository) // interface/clase — no es el token

// Bien
.overrideProvider(MY_ENTITY_REPOSITORY) // el Symbol exacto del port
.useValue(mockRepository)
```

Mismo principio al proveer mocks: `{provide: MY_ENTITY_REPOSITORY, useValue: mock}` con métodos tipados ejercitados por el test; una factory completa solo si el contrato compartido la necesita (skill `nestjs-testing-patterns`).

- `compile()` debe llamarse (y awaitearse) antes de `module.get(...)`.
- Si el servicio tiene lógica en `onModuleInit`, crear la app y llamar `await app.init()`.

---

## Cucumber/BDD Issues

### Estructura BDD sugerida

```
test/bdd/
├── features/            # por bounded context, NO por nivel de test
│   ├── orders/
│   ├── products/
│   └── domain/          # dominio puro
├── steps/{bc}/          # Step definitions (*.steps.ts), mismo BC que el feature
└── support/             # World, hooks, helpers (world.ts)
```

El nivel de test se declara con **tags** (`@unit`), no con la carpeta: el perfil `unit` de
`cucumber.js` filtra por tag sobre todos los features. Acotar `paths` a una carpeta de nivel
hace que el perfil no encuentre nada y, según el runner, salga con código 0 — un verde falso.

Un `cucumber.js` típico define perfiles como `default` (todos los features) y `unit` (filtra `@unit`); corre con el comando BDD del proyecto (Taskfile, scripts de `package.json`, `npx cucumber-js`).

### "Step not found" / "Undefined step"

1. **Mismatch de expresión** — el step del `.feature` no coincide con el string/regex del definition; usar `{string}` para capturar valores entre comillas.
2. **Archivo de steps fuera del glob** — `cucumber.js` solo carga los archivos que coinciden con su glob (p. ej. `test/bdd/steps/**/*.steps.ts`); un archivo fuera de esa ruta no se registra.
3. **Case-sensitive** — `Given` vs `given` en el `.feature`.

### Estado entre Steps

Cucumber reinicia el `World` entre escenarios; el estado del mismo escenario se comparte vía `this` tipado con el World del proyecto (p. ej. `test/bdd/support/world.ts`, ver skill `nestjs-testing-patterns`).

```typescript
Given<AppWorld>('an order exists', async function () {
  this.myEntity = await createMyEntity(); // disponible en steps siguientes
});
```

- **Step asíncrono sin `await`** → el siguiente step puede correr antes; los steps async siempre awaitean.
- **Hooks** — `Before`/`After` en `test/bdd/support/` para setup/cleanup por escenario.

### Tags

```bash
cucumber-js --tags "@unit and @products"   # combinación
cucumber-js --tags "not @e2e"              # exclusión
```

---

## Prisma en Tests

### No Usar PrismaService Real en Unit Tests

```typescript
// Mal — conecta a DB real
providers: [PrismaService];

// Bien — mock del repositorio directamente
providers: [{provide: MY_ENTITY_REPOSITORY, useValue: mockEntityRepository}];
```

### PrismaService en Integration Tests (con DB)

```typescript
afterAll(async () => {
  await prisma.$disconnect(); // Evitar que el pool quede abierto
});
```

Si el pool no se cierra, Jest cuelga al terminar con `Jest did not exit one second after the test run has completed.` Fix: cerrar conexiones, módulos y timers en cleanup. No uses `--forceExit` para dar por resuelto el leak.
