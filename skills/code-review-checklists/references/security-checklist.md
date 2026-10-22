# Security Review Checklist

## Multi-Tenancy (CRITICAL)

### Tenant Isolation

```typescript
// ❌ Missing tenant filter — cross-tenant data leak!
async findById(id: string): Promise<Order | null> {
  return this.prisma.order.findUnique({ where: { id } });
}

// ✅ Always filter by tenant
async findById(id: string, tenantId: string): Promise<Order | null> {
  return this.prisma.order.findUnique({
    where: { id, tenantId },
  });
}
```

### Check ALL Queries

- [ ] Every `findMany` includes `tenantId` in `where`
- [ ] Every `findUnique` validates `tenantId` matches
- [ ] Every `update` includes `tenantId` in `where`
- [ ] Every `delete` includes `tenantId` in `where`
- [ ] Raw SQL queries parameterize `tenantId`

### Handler-Level Validation

```typescript
// ✅ Verify entity belongs to requesting tenant
const product = await this.repo.findById(query.productId);
if (!product || product.tenantId !== query.tenantId) {
  throw ProductError.notFound(query.productId);
}
```

## Input Validation (CRITICAL)

### DTO Validation

```typescript
// ❌ No length limit — payload abuse
@IsString()
name: string;

// ✅ Bounded input
@IsString()
@MaxLength(500)
@IsNotEmpty()
name!: string;
```

### Required Decorators

- [ ] `@IsNotEmpty()` on required fields
- [ ] `@MaxLength()` on all strings
- [ ] `@Min()` / `@Max()` on numbers
- [ ] `@IsEnum()` or `@IsIn()` for enum values
- [ ] `@IsUUID()` for ID fields from user input
- [ ] `@Type(() => Number)` for query params (they arrive as strings)

### SQL Injection Prevention

```typescript
// ❌ String concatenation in raw SQL
const result = await this.prisma.$queryRaw`
  SELECT * FROM products WHERE name = '${userInput}'
`;

// ✅ Parameterized query
const result = await this.prisma.$queryRaw`
  SELECT * FROM products WHERE name = ${userInput}
`;

// ✅ Even better: use Prisma's query builder
const result = await this.prisma.product.findMany({
  where: {name: userInput},
});
```

## Authentication & Authorization (CRITICAL)

### Guards

- [ ] All controllers have `@UseGuards(JwtAuthGuard, TenantContextGuard, PermissionsGuard)` (o los guards equivalentes del proyecto)
- [ ] All endpoints declare the permission/role they require (decorador propio del proyecto)
- [ ] Public endpoints explicitly marked with `@Public()` decorator (o equivalente)
- [ ] No endpoints accidentally bypassing auth

### Permission Scopes

- [ ] Read operations use read scope
- [ ] Write operations use write scope
- [ ] Delete operations use delete/admin scope
- [ ] Sensitive operations (credentials, billing) use elevated scopes

## Data Exposure (WARNING)

### Response Filtering

```typescript
// ❌ Exposing internal/sensitive data
return {
  ...order.toPrimitives(),
  apiSecret: order.apiSecret, // NEVER expose!
  internalNotes: order.internalNotes,
};

// ✅ Explicit response DTO
return {
  id: order.id,
  number: order.number,
  total: order.total,
  status: order.status,
};
```

### Error Messages

```typescript
// ❌ Leaking implementation details
throw new Error(`Prisma query failed: ${error.message}`);

// ✅ Domain error without internals
throw ProductError.notFound(id);
```

### Logging

```typescript
// ❌ PII in logs
this.logger.log(`Processing order for customer ${name}, email ${email}`);

// ✅ Minimal context
this.logger.log(`Processing order ${orderId} for tenant ${tenantId}`);
```

## API Security (WARNING)

- [ ] Rate limiting configured (ThrottlerModule)
- [ ] CORS configured with specific origins
- [ ] Helmet enabled for security headers
- [ ] No sensitive data in URL query parameters
- [ ] File upload size limits configured
- [ ] API keys rotated regularly (gestor de secretos)
