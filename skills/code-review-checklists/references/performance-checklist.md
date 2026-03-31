# Performance Review Checklist

## Database Queries (CRITICAL)

### N+1 Detection

```typescript
// ❌ N+1: DB call inside loop
for (const id of ids) {
  const item = await this.repo.findById(id); // N queries!
}

// ✅ Batch: single query
const items = await this.repo.findByIds(ids); // 1 query
```

### Missing Pagination

```typescript
// ❌ Unbounded query — could return millions
const all = await this.prisma.invoice.findMany({
  where: {organizationId},
});

// ✅ Always paginate
const page = await this.prisma.invoice.findMany({
  where: {organizationId},
  skip: (page - 1) * limit,
  take: limit,
  orderBy: {createdAt: 'desc'},
});
```

### Over-fetching

```typescript
// ❌ Fetching all columns when only need count
const items = await this.prisma.invoice.findMany({where: {status: 'active'}});
return items.length;

// ✅ Use count
const count = await this.prisma.invoice.count({where: {status: 'active'}});
```

### Select Only What You Need

```typescript
// ❌ Full entity when only need ID and status
const invoices = await this.prisma.invoice.findMany({ where: { ... } });

// ✅ Select specific fields
const invoices = await this.prisma.invoice.findMany({
  where: { ... },
  select: { id: true, status: true },
});
```

### Missing Indexes

Check `schema.prisma` for composite indexes on:

- Frequently filtered fields: `organizationId + status`
- Pagination sort fields: `organizationId + createdAt`
- Unique constraints: `organizationId + externalId`

```prisma
@@index([organizationId, status])
@@index([organizationId, createdAt(sort: Desc)])
@@unique([organizationId, externalId])
```

## Async Operations (WARNING)

### Sequential vs Parallel

```typescript
// ❌ Sequential — 3x slower
const user = await this.userRepo.findById(userId);
const org = await this.orgRepo.findById(orgId);
const plan = await this.planRepo.findById(planId);

// ✅ Parallel — 1x
const [user, org, plan] = await Promise.all([
  this.userRepo.findById(userId),
  this.orgRepo.findById(orgId),
  this.planRepo.findById(planId),
]);
```

### Fire-and-Forget

```typescript
// ❌ Awaiting non-critical operation
await this.notificationService.send(notification); // blocks response

// ✅ Explicit fire-and-forget via event/queue
await this.outboxRepo.save(new NotificationEvent(notification)); // async via SQS
```

## Memory (WARNING)

### Unbounded Arrays

```typescript
// ❌ Loading all records into memory
const allMappings = await this.repo.findAll(orgId);
const filtered = allMappings.filter(m => m.status === 'pending');

// ✅ Filter at DB level
const pending = await this.repo.findByStatus(orgId, 'pending', {page, limit});
```

### Large Response Bodies

```typescript
// ❌ Returning full entities with all relations
return invoices.map(i => i.toPrimitives()); // includes items, taxes, payments...

// ✅ Return summary DTOs for list endpoints
return invoices.map(i => ({
  id: i.id,
  folio: i.folio,
  total: i.total,
  status: i.status,
}));
```

## Batch Operations (INFO)

```typescript
// ❌ Individual inserts in loop
for (const item of items) {
  await this.prisma.invoiceItem.create({data: item});
}

// ✅ Batch insert
await this.prisma.invoiceItem.createMany({data: items});

// ✅ Batch update
await this.prisma.productMapping.updateMany({
  where: {id: {in: ids}, organizationId},
  data: {status: 'confirmed'},
});
```

## Caching Opportunities (INFO)

Consider Redis caching for:

- SAT catalog lookups (rarely change)
- Organization config (changes infrequently)
- User permissions (changes on role update)
- Exchange rates (daily update)

Pattern:

```typescript
async findCached(key: string): Promise<T | null> {
  const cached = await this.redis.get(key);
  if (cached) return JSON.parse(cached);

  const fresh = await this.repo.find(key);
  if (fresh) await this.redis.set(key, JSON.stringify(fresh), 'EX', 3600);
  return fresh;
}
```
