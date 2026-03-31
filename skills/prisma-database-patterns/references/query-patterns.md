# Query Patterns

Patrones de queries Prisma para proyectos NestJS.

## Soft Deletes

No hay soporte nativo en Prisma 7. Patrón manual:

```typescript
// En repository: siempre filtrar deletedAt
async findById(id: string): Promise<Entity | null> {
  const record = await this.prisma.model.findFirst({
    where: { id, deletedAt: null },
  });
  return record ? this.mapToDomain(record) : null;
}

// Soft delete: update, no delete
async delete(id: string): Promise<void> {
  await this.prisma.model.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
}
```

## Multi-Tenancy Filters

**SIEMPRE** filtrar por `organizationId` en queries:

```typescript
// CORRECTO
await this.prisma.invoice.findMany({
  where: {organizationId, deletedAt: null},
});

// INCORRECTO — cross-tenant data leak
await this.prisma.invoice.findMany({
  where: {id},
});
```

## Pagination Pattern

```typescript
async search(params: SearchParams): Promise<PaginatedResult<Entity>> {
  const { organizationId, page = 1, limit = 20, ...filters } = params;
  const skip = (page - 1) * limit;

  const [records, total] = await Promise.all([
    this.prisma.model.findMany({
      where: { organizationId, deletedAt: null, ...filters },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    this.prisma.model.count({
      where: { organizationId, deletedAt: null, ...filters },
    }),
  ]);

  return {
    data: records.map(r => this.mapToDomain(r)),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}
```

## N+1 Prevention

```typescript
// BAD: N+1
for (const invoice of invoices) {
  const items = await this.prisma.invoiceItem.findMany({
    where: {invoiceId: invoice.id},
  });
}

// GOOD: single query with include
const invoices = await this.prisma.invoice.findMany({
  where: {organizationId},
  include: {items: true},
});

// GOOD: batch query
const items = await this.prisma.invoiceItem.findMany({
  where: {invoiceId: {in: invoiceIds}},
});
```

## Batch Operations

```typescript
// Bulk create
await this.prisma.model.createMany({
  data: entities.map(e => e.toPrimitives()),
  skipDuplicates: true,
});

// Bulk update
await this.prisma.model.updateMany({
  where: {organizationId, status: 'pending'},
  data: {status: 'confirmed', updatedAt: new Date()},
});

// Transaction
await this.prisma.$transaction([
  this.prisma.invoice.update({where: {id}, data: {status: 'cancelled'}}),
  this.prisma.cancellation.create({data: {invoiceId: id, reason}}),
]);
```

## Repository Adapter Pattern

```typescript
@Injectable()
export class PrismaEntityRepository implements EntityRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(entity: Entity): Promise<void> {
    const data = entity.toPrimitives();
    await this.prisma.model.upsert({
      where: {id: data.id},
      create: data,
      update: data,
    });
  }

  async findById(id: string): Promise<Entity | null> {
    const record = await this.prisma.model.findFirst({
      where: {id, deletedAt: null},
    });
    return record ? this.mapToDomain(record) : null;
  }

  private mapToDomain(record: PrismaModel): Entity {
    return Entity.fromPrimitives({
      id: record.id,
      organizationId: record.organizationId,
      // ... map all fields
    });
  }
}
```
