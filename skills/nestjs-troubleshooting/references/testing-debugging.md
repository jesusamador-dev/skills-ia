# Testing Debugging

Stack: Jest 30 + ts-jest 29, @nestjs/testing 11, @cucumber/cucumber 12 (BDD), SWC compiler.

---

## Jest Configuration

El proyecto no tiene un `jest.config.js` en la raíz — la configuración de Jest para unit tests está en `package.json` o en un archivo separado. Los e2e usan `test/jest-e2e.json`. El BDD usa Cucumber con `cucumber.js`.

Path aliases en tsconfig:

```json
{
  "paths": {
    "@shared/*": ["shared/*"],
    "@/*": ["*"]
  }
}
```

Estos aliases DEBEN tener su equivalente `moduleNameMapper` en cualquier configuración de Jest para que los imports resuelvan.

---

## Common Jest Issues

### "Cannot find module '@/...'" o "Cannot find module '@shared/...'"

**Causa**: Jest no conoce los path aliases de tsconfig — no usa `tsconfig-paths` por defecto.

**Fix en jest config**:

```javascript
// jest.config.js o sección "jest" en package.json
module.exports = {
  moduleNameMapper: {
    '^@shared/(.*)$': '<rootDir>/src/shared/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transform: {
    '^.+\\.(t|j)s$': ['ts-jest', {tsconfig: 'tsconfig.json'}],
  },
};
```

Para BDD con Cucumber, esto es manejado por `tsconfig-paths/register` en `cucumber.js`:

```javascript
requireModule: ['ts-node/register', 'tsconfig-paths/register'],
```

### "Unexpected token" / Transform Error

**Causa**: ts-jest no está transformando el archivo, o hay un mismatch de versiones.

**Fix**:

```javascript
// Asegurarse que la transformación cubre todos los archivos relevantes
transform: {
  '^.+\\.(t|j)s$': 'ts-jest',
},
moduleFileExtensions: ['js', 'json', 'ts'],
```

Si el error viene de un archivo en `node_modules` que usa ESM:

```javascript
transformIgnorePatterns: [
  'node_modules/(?!(some-esm-package)/)',
],
```

### Test Timeout / "Exceeded timeout of 5000 ms"

**Causas**: Operación asíncrona no resuelve, mock que cuelga, o conexión DB real en unit test.

**Fix**:

```typescript
// Aumentar timeout para un test específico
it('should do slow thing', async () => { ... }, 30000);

// O globalmente en jest-setup.ts
jest.setTimeout(30000);

// Verificar que no hay conexiones reales — usar mocks de repositorio
// Ver: nestjs-testing-patterns skill para patrones de mock
```

### Mock no Funciona / Mock no se Resetea

**Causa**: `jest.clearAllMocks()` o `jest.resetAllMocks()` no está en `beforeEach`.

**Fix**:

```typescript
describe('CreateMappingHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks(); // Limpia calls y resultados
    // jest.resetAllMocks(); // También resetea implementaciones
    // jest.restoreAllMocks(); // Restaura spies a original
  });
});
```

**Diferencia importante**:

- `clearAllMocks()` → limpia `.mock.calls`, `.mock.instances` — NO resetea implementación
- `resetAllMocks()` → limpia calls + resetea implementaciones a `undefined`
- `restoreAllMocks()` → solo para `jest.spyOn()`, restaura la función original

### Mock de Módulo Completo no Aplicado

```typescript
// Si jest.mock() no está al top-level del archivo, puede no aplicar
jest.mock(
  '@/products/infrastructure/adapters/repositories/prisma/prisma-product-mapping.repository',
);

describe('...', () => {
  // Ahora el módulo está mockeado
});
```

### Async Test sin await / sin return

```typescript
// Mal — el test pasa aunque la assertion falle (promesa no esperada)
it('should reject', () => {
  expect(handler.execute(command)).rejects.toThrow(MappingNotFoundError);
});

// Bien
it('should reject', async () => {
  await expect(handler.execute(command)).rejects.toThrow(MappingNotFoundError);
});
```

---

## NestJS TestingModule Issues

### Override de Provider no Funciona

```typescript
// Mal — el orden importa, y el override debe ser del mismo token
const module = await Test.createTestingModule({
  imports: [ProductsModule],
})
  .overrideProvider(ProductMappingRepository) // Mal — usar el Symbol, no la clase/interface
  .useValue(mockRepository)
  .compile();

// Bien
const module = await Test.createTestingModule({
  imports: [ProductsModule],
})
  .overrideProvider(PRODUCT_MAPPING_REPOSITORY) // El Symbol exacto
  .useValue(mockRepository)
  .compile();
```

### Patrón para Handler Unit Test

```typescript
// Patrón establecido en el proyecto
describe('CreateMappingHandler', () => {
  let handler: CreateMappingHandler;
  let mockMappingRepository: jest.Mocked<ProductMappingRepository>;

  beforeEach(async () => {
    mockMappingRepository = {
      save: jest.fn(),
      findById: jest.fn(),
      findByExternalId: jest.fn(),
      // ... todos los métodos del interface
    };

    const module = await Test.createTestingModule({
      providers: [
        CreateMappingHandler,
        {
          provide: PRODUCT_MAPPING_REPOSITORY,
          useValue: mockMappingRepository,
        },
      ],
    }).compile();

    handler = module.get(CreateMappingHandler);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });
});
```

### `compile()` no Llamado

```typescript
// Mal — get() antes de compile()
const module = Test.createTestingModule({ ... });
const service = module.get(MyService); // ERROR

// Bien
const module = await Test.createTestingModule({ ... }).compile();
const service = module.get(MyService);
```

### Módulo no Inicializado (onModuleInit no ejecutado)

```typescript
// Si el servicio tiene lógica en onModuleInit, llamar init() explícitamente
const app = module.createNestApplication();
await app.init();
```

---

## Cucumber/BDD Issues

### Estructura del Proyecto BDD

```
test/bdd/
├── features/
│   ├── domain/          # @unit — lógica de dominio pura
│   ├── application/     # @integration — handlers con mocks de repo
│   └── e2e/             # @e2e — HTTP real con DB real
├── steps/               # Step definitions (*.steps.ts)
└── support/             # World, hooks, helpers
```

### Comandos

```bash
pnpm test:bdd                   # Todos los features
pnpm test:bdd:unit              # Solo @unit
pnpm test:bdd:integration       # Solo @integration
pnpm test:bdd:e2e               # Solo @e2e
```

### "Step not found" / "Undefined step"

**Causas**:

1. **Regex mismatch** — el step en `.feature` no coincide con la regex/string en el step definition.

   ```gherkin
   # Feature
   Given a product mapping with id "abc-123"

   # Step file — mal (falta comillas en regex)
   Given('a product mapping with id {string}', ...) // Bien — usar {string} para capturar con comillas
   Given(/a product mapping with id (.+)/, ...)      // Bien — regex explícita
   ```

2. **Archivo de steps no importado** — `cucumber.js` requiere `test/bdd/steps/**/*.steps.ts`. Si el archivo está fuera de esa ruta, no se registrará.

3. **Typo en el step** — Cucumber es case-sensitive. `Given` vs `given` en el `.feature`.

### Estado no Compartido entre Steps

Cucumber reinicia el mundo (`World`) entre cada escenario. Para compartir estado entre steps del mismo escenario, usar la instancia `this` (World):

```typescript
// support/world.ts
import {setWorldConstructor, World} from '@cucumber/cucumber';

export class LummyWorld extends World {
  productMapping?: ProductMapping;
  lastError?: Error;
}

setWorldConstructor(LummyWorld);

// steps/product-mapping.steps.ts
import {Given, When, Then} from '@cucumber/cucumber';
import {LummyWorld} from '../support/world';

Given<LummyWorld>('a product mapping exists', async function () {
  this.productMapping = await createProductMapping(); // disponible en steps siguientes
});

Then<LummyWorld>('the mapping should have status {string}', function (status: string) {
  expect(this.productMapping?.status).toBe(status); // accede al estado del Given
});
```

### Step Asíncrono sin await

```typescript
// Mal — el step retorna sin esperar
When('I create a mapping', function () {
  handler.execute(command); // NO awaited — el siguiente step puede correr antes
});

// Bien
When('I create a mapping', async function () {
  await handler.execute(command);
});
```

### Hook de Limpieza

```typescript
// support/hooks.ts
import {Before, After} from '@cucumber/cucumber';

Before(async function () {
  // Setup antes de cada escenario
  await prisma.productMapping.deleteMany({where: {organizationId: 'test-org'}});
});

After(async function () {
  // Cleanup después de cada escenario
  jest.clearAllMocks();
});
```

### Tags no Filtran Correctamente

```gherkin
@unit @products
Feature: Product Mapping

  @unit
  Scenario: Create a mapping
    ...
```

```bash
# Ejecutar solo escenarios con tag @products
pnpm cucumber-js --tags "@products"

# Excluir
pnpm cucumber-js --tags "not @e2e"

# Combinación
pnpm cucumber-js --tags "@unit and @products"
```

---

## SWC + Jest Interacción

El proyecto usa SWC para el servidor (`nest-cli.json`), pero Jest usa `ts-jest` para los tests (ver `test/jest-e2e.json`). Si hay inconsistencias de transformación:

```bash
# Correr un test específico con más detalle
pnpm jest --testPathPattern="create-mapping" --verbose

# Ver por qué un test falla con más contexto
pnpm jest --testPathPattern="create-mapping" --no-coverage --runInBand
```

`--runInBand` ejecuta tests en serie (sin workers paralelos), útil para debuggear problemas de concurrencia o leaks de estado entre tests.

---

## Prisma en Tests

### No Usar PrismaService Real en Unit Tests

```typescript
// Mal — conecta a DB real
providers: [PrismaService];

// Bien — mock del repositorio directamente
providers: [{provide: PRODUCT_MAPPING_REPOSITORY, useValue: mockMappingRepository}];
```

### PrismaService en Integration Tests (con DB)

```typescript
// Para tests que necesitan DB real (e2e, integration)
const module = await Test.createTestingModule({
  imports: [SharedModule], // incluye PrismaService
  providers: [PrismaProductMappingRepository],
}).compile();

const prisma = module.get(PrismaService);

afterAll(async () => {
  await prisma.$disconnect(); // Evitar que el pool quede abierto
});
```

Si el pool no se cierra, Jest colgará después de que los tests terminen con:

```
Jest did not exit one second after the test run has completed.
```

Fix: `--forceExit` flag (último recurso) o asegurarse de cerrar todas las conexiones en `afterAll`.
