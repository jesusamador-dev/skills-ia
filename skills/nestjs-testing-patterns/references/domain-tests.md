# Domain Tests Patterns

Ejemplos ilustrativos: usa entidades/VOs, factories e ids válidos del BC real. Para errores comprueba tipo/código y estado preservado, no solo un `toThrow()` amplio. Fija reloj si el comportamiento depende de tiempo; evita tests que solo repitan campos o getters sin una invariante. Incluye límites, NaN/infinito cuando aplique, rehidratación sin efectos y mutación de entradas/salidas para VOs con props anidadas.

## Entity Tests

```typescript
describe('MyEntity', () => {
  const createValidMapping = (overrides: Partial<CreateMyEntityParameters> = {}) => {
    return MyEntity.create({
      tenantId: 'org-1',
      productName: 'Laptop HP ProBook',
      externalId: 'SKU-001',
      source: ExternalSource.create('API'),
      ...overrides,
    });
  };

  describe('create', () => {
    it('should create with pending status', () => {
      const mapping = createValidMapping();
      expect(mapping.status).toBe('pending');
      expect(mapping.tenantId).toBe('org-1');
      expect(mapping.productName).toBe('Laptop HP ProBook');
    });

    it('should generate a UUID', () => {
      const mapping = createValidMapping();
      expect(mapping.id.value).toBeDefined();
      expect(mapping.id.value).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });
  });

  describe('state transitions', () => {
    it('should transition to classified on applyClassification', () => {
      const mapping = createValidMapping();

      mapping.applyClassification({
        satProductCode: '43211500',
        satProductDescription: 'Computadoras portátiles',
        confidence: 0.92,
      });

      expect(mapping.isClassified()).toBe(true);
      expect(mapping.satProductCode).toBe('43211500');
    });

    it('should transition to confirmed on confirm', () => {
      const mapping = createValidMapping();
      mapping.applyClassification({satProductCode: '43211500', confidence: 0.9});
      mapping.confirm('user-1');
      expect(mapping.isConfirmed()).toBe(true);
    });

    it('should throw when confirming a pending mapping', () => {
      const mapping = createValidMapping();
      expect(() => mapping.confirm('user-1')).toThrow();
    });
  });

  describe('toPrimitives / fromPrimitives', () => {
    it('should serialize and deserialize consistently', () => {
      const original = createValidMapping();
      const primitives = original.toPrimitives();
      const restored = MyEntity.fromPrimitives(primitives);
      expect(restored.toPrimitives()).toEqual(primitives);
    });

    it('should preserve all fields', () => {
      const mapping = createValidMapping();
      const primitives = mapping.toPrimitives();

      expect(primitives).toHaveProperty('id');
      expect(primitives).toHaveProperty('tenantId', 'org-1');
      expect(primitives).toHaveProperty('productName', 'Laptop HP ProBook');
      expect(primitives).toHaveProperty('status', 'pending');
    });
  });
});
```

## Value Object Tests

```typescript
describe('MappingConfidence', () => {
  describe('create', () => {
    it('should create from valid number', () => {
      const confidence = MappingConfidence.create(0.95);
      expect(confidence.toNumber()).toBe(0.95);
    });

    it('should create from string', () => {
      const confidence = MappingConfidence.create('0.85');
      expect(confidence.toNumber()).toBe(0.85);
    });

    it.each([-0.1, 1.5, -1, 2])('should throw for invalid value: %s', value => {
      expect(() => MappingConfidence.create(value)).toThrow();
    });
  });

  describe('thresholds', () => {
    it.each([
      [0.9, true, false, false],
      [0.85, true, false, false],
      [0.7, false, true, false],
      [0.65, false, true, false],
      [0.3, false, false, true],
      [0.0, false, false, true],
    ])('value %s → high=%s, medium=%s, low=%s', (value, high, medium, low) => {
      const c = MappingConfidence.create(value);
      expect(c.isHigh()).toBe(high);
      expect(c.isMedium()).toBe(medium);
      expect(c.isLow()).toBe(low);
    });
  });

  describe('factory methods', () => {
    it('zero() should create 0 confidence', () => {
      expect(MappingConfidence.zero().toNumber()).toBe(0);
    });

    it('fromPrimitives should deserialize', () => {
      const c = MappingConfidence.fromPrimitives(0.75);
      expect(c.toNumber()).toBe(0.75);
    });
  });
});
```

## Domain Error Tests

```typescript
describe('MyDomainError', () => {
  it('should create productNotFound error', () => {
    const error = MyDomainError.productNotFound('mapping-123');
    expect(error.message).toContain('mapping-123');
    expect(error.code).toBe('CLASSIFICATION_ERROR');
  });

  it('should be instance of DomainError', () => {
    const error = MyDomainError.noCandidatesFound('Laptop');
    expect(error).toBeInstanceOf(DomainError);
  });
});
```

## Domain Service Tests

```typescript
describe('SequenceAllocationService', () => {
  let service: SequenceAllocationService;

  beforeEach(() => {
    service = new SequenceAllocationService();
  });

  it('should allocate next code number', () => {
    const sequence = SequenceGenerator.create({serie: 'A', lastNumber: 100});
    const code = service.allocateNext(sequence);
    expect(code.number).toBe(101);
    expect(code.serie).toBe('A');
  });
});
```

## Test Data Helpers

Keep test helpers simple and close to tests:

```typescript
// Helper function at top of test file
const createTestMapping = (overrides: Partial<MyEntityPrimitives> = {}): MyEntity => {
  return MyEntity.fromPrimitives({
    id: '00000000-0000-4000-8000-000000000001',
    tenantId: 'org-1',
    productName: 'Test Product',
    status: 'pending',
    satProductCode: null,
    confidence: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  });
};
```
