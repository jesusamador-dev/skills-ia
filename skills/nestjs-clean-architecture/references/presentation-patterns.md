# Presentation Patterns Reference

## Controller

Los snippets siguientes ilustran estructura; los tipos de ejemplo se adaptan al contrato real del BC. El DTO no decide tenant/actor: construye los argumentos explícitamente desde identidad y scope validados. No pases objetos HTTP enteros a persistencia.

Los guards de auth, tenant y autorización son GLOBALES (`APP_GUARD` en `AppModule`). El comportamiento por endpoint/controller se controla con decoradores: metadata (p. ej. `@Public()` para endpoints sin auth, un decorador de scope de tenant o un decorador de permisos propios del proyecto). Un `@UseGuards()` local solo se admite como complemento explícito y DI-safe, nunca para sustituir esos guards globales. El id del tenant llega por path param y un guard global lo valida contra la identidad.

Un decorador de permisos (aquí `@RequirePermission`, nombre ilustrativo) declara la **capacidad** que exige el endpoint (`'orders.write'`), no el rol de quien la tiene: el rol se traduce a capacidades en un catálogo central de permisos. El permiso debe existir en ese catálogo y ser concreto — se verifica al arrancar, así que un typo tumba el boot en vez de aparecer como 403 en producción. Sirve a nivel de clase (valor por defecto del controller) y de método (lo afina).

```typescript
import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  ParseUUIDPipe,
  Query,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import {CommandBus, QueryBus} from '@nestjs/cqrs';
import {ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery} from '@nestjs/swagger';
// Rutas ilustrativas: usa los decoradores y tipos equivalentes de tu proyecto.
import {AuthenticatedIdentity} from '@shared/domain/value-objects/authenticated-identity.value-object';
import {CurrentIdentity} from '@shared/presentation/decorators/current-identity.decorator';
import {IdempotencyKey} from '@shared/presentation/decorators/idempotency-key.decorator';
import {RequirePermission} from '@shared/presentation/decorators/require-permission.decorator';
import {ScopedToTenant} from '@shared/presentation/decorators/scoped-to-tenant.decorator';

@ApiTags('Products')
@Controller({path: 'tenants', version: '1'})
@ScopedToTenant({type: 'tenant', paramName: 'id'})
export class ProductController {
  private readonly logger = new Logger(ProductController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Post(':id/products')
  @RequirePermission('products.write')
  @HttpCode(HttpStatus.CREATED)
  @IdempotencyKey()
  @ApiOperation({summary: 'Create a product'})
  @ApiResponse({status: 201, description: 'Product created', type: ProductResponseDto})
  @ApiResponse({status: 400, description: 'Invalid input'})
  @ApiResponse({status: 401, description: 'Unauthorized'})
  async create(
    @Param('id', ParseUUIDPipe) tenantId: string,
    @CurrentIdentity() identity: AuthenticatedIdentity,
    @Body() dto: CreateProductDto,
  ): Promise<ProductResponseDto> {
    return this.commandBus.execute(new CreateProductCommand(tenantId, dto, identity.userId));
  }

  @Get(':id/products')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({summary: 'List products'})
  @ApiQuery({name: 'page', required: false, type: Number})
  @ApiQuery({name: 'limit', required: false, type: Number})
  @ApiQuery({name: 'status', required: false, enum: ProductStatus})
  @ApiResponse({status: 200, type: PaginatedProductsResponseDto})
  async list(
    @Param('id', ParseUUIDPipe) tenantId: string,
    @Query() filters: ListProductsDto,
  ): Promise<PaginatedProductsResponseDto> {
    return this.queryBus.execute(new ListProductsQuery(tenantId, filters));
  }

  @Get(':id/products/:productId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({summary: 'Get product by ID'})
  @ApiParam({name: 'productId', description: 'Product ID'})
  @ApiResponse({status: 200, type: ProductDetailResponseDto})
  @ApiResponse({status: 404, description: 'Product not found'})
  async getById(
    @Param('id', ParseUUIDPipe) tenantId: string,
    @Param('productId', ParseUUIDPipe) productId: string,
  ): Promise<ProductDetailResponseDto> {
    return this.queryBus.execute(new GetProductByIdQuery(productId, tenantId));
  }

  @Patch(':id/products/:productId/publish')
  @RequirePermission('products.write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({summary: 'Publish a product'})
  @ApiResponse({status: 200, type: ProductResponseDto})
  async publish(
    @Param('id', ParseUUIDPipe) tenantId: string,
    @Param('productId', ParseUUIDPipe) productId: string,
    @CurrentIdentity() identity: AuthenticatedIdentity,
    @Body() dto: PublishProductDto,
  ): Promise<ProductResponseDto> {
    await this.commandBus.execute(
      new PublishProductCommand(tenantId, productId, identity.userId, dto),
    );
    return this.queryBus.execute(new GetProductByIdQuery(productId, tenantId));
  }
}
```

## Request DTO

```typescript
import {ApiProperty, ApiPropertyOptional} from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  MaxLength,
  IsOptional,
  IsNumber,
  IsInt,
  Min,
  Max,
  IsIn,
} from 'class-validator';

export class CreateProductDto {
  @ApiProperty({description: 'Product name', example: 'Laptop 14 pulgadas', maxLength: 500})
  @IsNotEmpty()
  @IsString()
  @MaxLength(500)
  productName!: string;

  @ApiPropertyOptional({description: 'Product description', maxLength: 1000})
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  productDescription?: string;

  @ApiPropertyOptional({description: 'External product ID from source system'})
  @IsOptional()
  @IsString()
  @MaxLength(100)
  externalId?: string;

  @ApiPropertyOptional({description: 'Unit price', minimum: 0})
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitPrice?: number;
}
```

## Response DTO

Inicializa campos mediante constructor/factory o asignación definida (`!`) cuando el mapper la garantice, conforme a `strictPropertyInitialization`. Swagger documenta; no valida ni filtra campos de salida por sí solo.

```typescript
import {ApiProperty, ApiPropertyOptional} from '@nestjs/swagger';

export class ProductResponseDto {
  @ApiProperty({description: 'Product ID', example: '3f2b8c1e-0000-4000-8000-000000000000'})
  id: string;

  @ApiProperty({description: 'Product name'})
  productName: string;

  @ApiPropertyOptional({description: 'Product SKU'})
  sku: string | null;

  @ApiProperty({
    description: 'Product status',
    enum: ['draft', 'published', 'archived'],
  })
  status: string;

  @ApiPropertyOptional({description: 'Unit price', minimum: 0})
  price: number | null;

  @ApiProperty({description: 'Created at'})
  createdAt: Date;
}

// Extended response with more detail
export class ProductDetailResponseDto extends ProductResponseDto {
  @ApiPropertyOptional({description: 'Product description'})
  description: string | null;

  @ApiPropertyOptional({type: [ProductVariantDto]})
  variants: ProductVariantDto[] | null;
}
```

## Pagination DTO

Importa `Type` de `class-transformer`, `IsInt`/`Min`/`Max` de `class-validator` y los decoradores Swagger usados. Valores enteros y límites se validan también en callers internos cuando corresponda.

```typescript
export class PaginationDto {
  @ApiPropertyOptional({default: 1, minimum: 1})
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({default: 20, minimum: 1, maximum: 100})
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
```

## Controllers Module

```typescript
import {Module} from '@nestjs/common';
import {CqrsModule} from '@nestjs/cqrs';
import {ApplicationModule} from '../../application/application.module';

@Module({
  imports: [CqrsModule, ApplicationModule],
  controllers: [ProductController, CategoryController],
})
export class ControllersModule {}
```

## Presentation Module

```typescript
import {Module} from '@nestjs/common';
import {ControllersModule} from './controllers/controllers.module';

@Module({
  imports: [ControllersModule],
  exports: [ControllersModule],
})
export class PresentationModule {}
```
