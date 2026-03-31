# Security Review Checklist

## Multi-Tenancy (CRITICAL)

### Tenant Isolation

```typescript
// ❌ Missing org filter — cross-tenant data leak!
async findById(id: string): Promise<Invoice | null> {
  return this.prisma.invoice.findUnique({ where: { id } });
}

// ✅ Always filter by organization
async findById(id: string, organizationId: string): Promise<Invoice | null> {
  return this.prisma.invoice.findUnique({
    where: { id, organizationId },
  });
}
```

### Check ALL Queries

- [ ] Every `findMany` includes `organizationId` in `where`
- [ ] Every `findUnique` validates `organizationId` matches
- [ ] Every `update` includes `organizationId` in `where`
- [ ] Every `delete` includes `organizationId` in `where`
- [ ] Raw SQL queries parameterize `organizationId`

### Handler-Level Validation

```typescript
// ✅ Verify entity belongs to requesting org
const mapping = await this.repo.findById(query.mappingId);
if (!mapping || mapping.organizationId !== query.organizationId) {
  throw ClassificationError.productNotFound(query.mappingId);
}
```

## Input Validation (CRITICAL)

### DTO Validation

```typescript
// ❌ No length limit — payload abuse
@IsString()
productName: string;

// ✅ Bounded input
@IsString()
@MaxLength(500)
@IsNotEmpty()
productName!: string;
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

- [ ] All controllers have `@UseGuards(JwtAuthGuard, OrganizationContextGuard, PermissionsGuard, OriginGuard)`
- [ ] All endpoints have `@RequirePermissions({ scopes: [...] })`
- [ ] Public endpoints explicitly marked with `@Public()` decorator
- [ ] No endpoints accidentally bypassing auth

### Permission Scopes

- [ ] Read operations use read scope
- [ ] Write operations use write scope
- [ ] Delete operations use delete/admin scope
- [ ] Sensitive operations (certificates, billing) use elevated scopes

## Data Exposure (WARNING)

### Response Filtering

```typescript
// ❌ Exposing internal/sensitive data
return {
  ...invoice.toPrimitives(),
  csdPrivateKey: invoice.csdPrivateKey, // NEVER expose!
  internalNotes: invoice.internalNotes,
};

// ✅ Explicit response DTO
return {
  id: invoice.id,
  folio: invoice.folio,
  total: invoice.total,
  status: invoice.status,
};
```

### Error Messages

```typescript
// ❌ Leaking implementation details
throw new Error(`Prisma query failed: ${error.message}`);

// ✅ Domain error without internals
throw ClassificationError.productNotFound(id);
```

### Logging

```typescript
// ❌ PII in logs
this.logger.log(`Processing invoice for RFC ${rfc}, email ${email}`);

// ✅ Minimal context
this.logger.log(`Processing invoice ${invoiceId} for org ${orgId}`);
```

## API Security (WARNING)

- [ ] Rate limiting configured (ThrottlerModule)
- [ ] CORS configured with specific origins
- [ ] Helmet enabled for security headers
- [ ] No sensitive data in URL query parameters
- [ ] File upload size limits configured
- [ ] API keys rotated regularly (Secrets Manager)
