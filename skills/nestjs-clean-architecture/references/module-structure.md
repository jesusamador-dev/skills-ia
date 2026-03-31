# Module Structure Reference

## Creating a New Feature Module

Every feature module follows 4 layers with strict dependency direction:

```
Presentation → Application → Domain ← Infrastructure
```

### Step 1: Domain Layer (Pure Business Logic)

No framework imports. Only TypeScript + shared domain base classes.

**Entity**:

```typescript
import {Entity, EntityIdProperties} from '@/shared/domain/entities/base.entity';
import {Uuid} from '@/shared/domain/value-objects/uuid.value-object';

export interface OrderProperties extends EntityIdProperties {
  organizationId: Uuid;
  customerId: Uuid;
  status: OrderStatus;
  total: number;
  createdAt: Date;
}

export interface OrderPrimitives {
  id: string;
  organizationId: string;
  customerId: string;
  status: string;
  total: number;
  createdAt: Date;
}

export class Order extends Entity<OrderProperties> {
  private constructor(props: OrderProperties) {
    super(props);
  }

  static create(params: CreateOrderParameters): Order {
    return new Order({
      id: Uuid.generate(),
      organizationId: Uuid.fromString(params.organizationId),
      customerId: Uuid.fromString(params.customerId),
      status: OrderStatus.PENDING,
      total: params.total,
      createdAt: new Date(),
    });
  }

  static fromPrimitives(data: OrderPrimitives): Order {
    return new Order({
      id: Uuid.fromString(data.id),
      organizationId: Uuid.fromString(data.organizationId),
      customerId: Uuid.fromString(data.customerId),
      status: data.status as OrderStatus,
      total: data.total,
      createdAt: data.createdAt,
    });
  }

  get organizationId(): string {
    return this.props.organizationId.value;
  }
  get status(): string {
    return this.props.status;
  }
  get total(): number {
    return this.props.total;
  }

  confirm(): void {
    if (this.props.status !== OrderStatus.PENDING) {
      throw OrderErrors.cannotConfirm(this.id.value, this.props.status);
    }
    this.props.status = OrderStatus.CONFIRMED;
  }

  toPrimitives(): OrderPrimitives {
    return {
      id: this.id.value,
      organizationId: this.props.organizationId.value,
      customerId: this.props.customerId.value,
      status: this.props.status,
      total: this.props.total,
      createdAt: this.props.createdAt,
    };
  }
}
```

**Repository Port**:

```typescript
export interface OrderRepository {
  save(order: Order): Promise<void>;
  update(order: Order): Promise<void>;
  findById(id: string): Promise<Order | null>;
  findByOrganization(orgId: string, params: PaginationParams): Promise<PaginatedResult<Order>>;
}

export const ORDER_REPOSITORY = Symbol('ORDER_REPOSITORY');
```

### Step 2: Application Layer (CQRS)

**Command**:

```typescript
export class CreateOrderCommand {
  constructor(
    public readonly organizationId: string,
    public readonly data: CreateOrderData,
    public readonly userId: string,
  ) {}
}
```

**Handler**:

```typescript
import {CommandHandler, ICommandHandler} from '@nestjs/cqrs';
import {Inject, Logger} from '@nestjs/common';
import {
  ORDER_REPOSITORY,
  OrderRepository,
} from '@/orders/domain/ports/repositories/order.repository';

@CommandHandler(CreateOrderCommand)
export class CreateOrderHandler implements ICommandHandler<CreateOrderCommand> {
  private readonly logger = new Logger(CreateOrderHandler.name);

  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepo: OrderRepository,
  ) {}

  async execute(command: CreateOrderCommand): Promise<CreateOrderResult> {
    this.logger.log(`Creating order for org ${command.organizationId}`);

    const order = Order.create({
      organizationId: command.organizationId,
      ...command.data,
    });

    await this.orderRepo.save(order);

    return {id: order.id.value, status: order.status};
  }
}
```

**Commands Module**:

```typescript
import {Module} from '@nestjs/common';
import {CqrsModule} from '@nestjs/cqrs';
import {InfrastructureModule} from '../../infrastructure/infrastructure.module';

const commandHandlers = [CreateOrderHandler, ConfirmOrderHandler];

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [...commandHandlers],
  exports: [...commandHandlers],
})
export class CommandsModule {}
```

### Step 3: Infrastructure Layer

**Prisma Repository**:

```typescript
import {Injectable} from '@nestjs/common';
import {PrismaService} from '@/shared/infrastructure/database/prisma/prisma.service';
import {OrderRepository} from '@/orders/domain/ports/repositories/order.repository';

@Injectable()
export class PrismaOrderRepository implements OrderRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(order: Order): Promise<void> {
    const data = order.toPrimitives();
    await this.prisma.order.create({data});
  }

  async findById(id: string): Promise<Order | null> {
    const record = await this.prisma.order.findUnique({where: {id}});
    return record ? this.mapToDomain(record) : null;
  }

  private mapToDomain(record: PrismaOrder): Order {
    return Order.fromPrimitives({
      id: record.id,
      organizationId: record.organizationId,
      customerId: record.customerId,
      status: record.status,
      total: record.total.toNumber(),
      createdAt: record.createdAt,
    });
  }
}
```

**DI Config**:

```typescript
import {Provider} from '@nestjs/common';
import {ORDER_REPOSITORY} from '@/orders/domain/ports/repositories/order.repository';
import {PrismaOrderRepository} from '../adapters/repositories/prisma/prisma-order.repository';

export const repositoryProviders: Provider[] = [
  {provide: ORDER_REPOSITORY, useClass: PrismaOrderRepository},
];

export const allInfrastructureProviders: Provider[] = [...repositoryProviders];
```

**Infrastructure Module**:

```typescript
@Module({
  imports: [SharedModule],
  providers: [...allInfrastructureProviders],
  exports: [...allInfrastructureProviders],
})
export class InfrastructureModule {}
```

### Step 4: Presentation Layer

**Controller**:

```typescript
@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
@UseGuards(JwtAuthGuard, OrganizationContextGuard, PermissionsGuard, OriginGuard)
export class OrdersController {
  private readonly logger = new Logger(OrdersController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions({scopes: [Scopes.ORDERS]})
  @ApiOperation({summary: 'Create a new order'})
  @ApiResponse({status: 201, type: OrderResponseDto})
  @ApiHeader({name: 'x-organization-id', required: true})
  async create(
    @CurrentOrganizationId() organizationId: string,
    @CurrentIdentity() identity: IJwtPayload,
    @Body() dto: CreateOrderDto,
  ): Promise<OrderResponseDto> {
    return this.commandBus.execute(new CreateOrderCommand(organizationId, dto, identity.sub));
  }
}
```

### Step 5: Root Module Wiring

```typescript
@Module({
  imports: [ApplicationModule, InfrastructureModule, PresentationModule],
})
export class OrdersModule {}
```

Then register in `src/app.module.ts`:

```typescript
imports: [
  // ... existing modules
  OrdersModule,
],
```
