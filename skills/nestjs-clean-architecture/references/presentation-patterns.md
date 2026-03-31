# Presentation Patterns Reference

## Controller

```typescript
import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Logger,
} from '@nestjs/common';
import {CommandBus, QueryBus} from '@nestjs/cqrs';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiHeader,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import {JwtAuthGuard} from '@/shared/infrastructure/guards/jwt-auth.guard';
import {OrganizationContextGuard} from '@/shared/infrastructure/guards/organization-context.guard';
import {PermissionsGuard} from '@/shared/infrastructure/guards/permissions.guard';
import {OriginGuard} from '@/shared/infrastructure/guards/origin.guard';
import {RequirePermissions} from '@/shared/infrastructure/decorators/require-permissions.decorator';
import {CurrentOrganizationId} from '@/shared/infrastructure/decorators/current-organization-id.decorator';
import {CurrentIdentity} from '@/shared/infrastructure/decorators/current-identity.decorator';
import {Scopes} from '@/auth/domain/constants/scopes.constants';

@ApiTags('Product Mappings')
@ApiBearerAuth()
@Controller('products/mappings')
@UseGuards(JwtAuthGuard, OrganizationContextGuard, PermissionsGuard, OriginGuard)
export class ProductMappingsController {
  private readonly logger = new Logger(ProductMappingsController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions({scopes: [Scopes.PRODUCTS]})
  @ApiOperation({summary: 'Create a product mapping'})
  @ApiHeader({name: 'x-organization-id', required: true, description: 'Organization ID'})
  @ApiResponse({status: 201, description: 'Mapping created', type: ProductMappingResponseDto})
  @ApiResponse({status: 400, description: 'Invalid input'})
  @ApiResponse({status: 401, description: 'Unauthorized'})
  async create(
    @CurrentOrganizationId() organizationId: string,
    @CurrentIdentity() identity: IJwtPayload,
    @Body() dto: CreateMappingDto,
  ): Promise<ProductMappingResponseDto> {
    return this.commandBus.execute(new CreateMappingCommand(organizationId, dto, identity.sub));
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @RequirePermissions({scopes: [Scopes.PRODUCTS]})
  @ApiOperation({summary: 'List product mappings'})
  @ApiQuery({name: 'page', required: false, type: Number})
  @ApiQuery({name: 'limit', required: false, type: Number})
  @ApiQuery({name: 'status', required: false, enum: MappingStatus})
  @ApiResponse({status: 200, type: PaginatedMappingsResponseDto})
  async list(
    @CurrentOrganizationId() organizationId: string,
    @Query() filters: ListMappingsDto,
  ): Promise<PaginatedMappingsResponseDto> {
    return this.queryBus.execute(new ListMappingsQuery(organizationId, filters));
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions({scopes: [Scopes.PRODUCTS]})
  @ApiOperation({summary: 'Get mapping by ID'})
  @ApiParam({name: 'id', description: 'Mapping ID'})
  @ApiResponse({status: 200, type: ProductMappingDetailResponseDto})
  @ApiResponse({status: 404, description: 'Mapping not found'})
  async getById(
    @CurrentOrganizationId() organizationId: string,
    @Param('id') id: string,
  ): Promise<ProductMappingDetailResponseDto> {
    return this.queryBus.execute(new GetMappingByIdQuery(id, organizationId));
  }

  @Patch(':id/confirm')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions({scopes: [Scopes.PRODUCTS]})
  @ApiOperation({summary: 'Confirm a mapping classification'})
  @ApiResponse({status: 200, type: ProductMappingResponseDto})
  async confirm(
    @CurrentOrganizationId() organizationId: string,
    @CurrentIdentity() identity: IJwtPayload,
    @Param('id') id: string,
    @Body() dto: ConfirmMappingDto,
  ): Promise<ProductMappingResponseDto> {
    await this.commandBus.execute(new ConfirmMappingCommand(organizationId, id, identity.sub, dto));
    return this.queryBus.execute(new GetMappingByIdQuery(id, organizationId));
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
  Min,
  Max,
  IsIn,
} from 'class-validator';

export class CreateMappingDto {
  @ApiProperty({description: 'Product name', example: 'Laptop HP ProBook', maxLength: 500})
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

```typescript
import {ApiProperty, ApiPropertyOptional} from '@nestjs/swagger';

export class ProductMappingResponseDto {
  @ApiProperty({description: 'Mapping ID', example: 'uuid-here'})
  id: string;

  @ApiProperty({description: 'Product name'})
  productName: string;

  @ApiPropertyOptional({description: 'SAT product code'})
  satProductCode: string | null;

  @ApiProperty({
    description: 'Mapping status',
    enum: ['pending', 'classified', 'confirmed', 'rejected'],
  })
  status: string;

  @ApiPropertyOptional({description: 'Classification confidence', minimum: 0, maximum: 1})
  confidence: number | null;

  @ApiProperty({description: 'Created at'})
  createdAt: Date;
}

// Extended response with more detail
export class ProductMappingDetailResponseDto extends ProductMappingResponseDto {
  @ApiPropertyOptional({description: 'SAT product description'})
  satProductDescription: string | null;

  @ApiPropertyOptional({type: [AlternativeCodeDto]})
  alternativeCodes: AlternativeCodeDto[] | null;
}
```

## Pagination DTO

```typescript
export class PaginationDto {
  @ApiPropertyOptional({default: 1, minimum: 1})
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({default: 20, minimum: 1, maximum: 100})
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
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
  controllers: [ProductMappingsController, SatCatalogController],
})
export class ControllersModule {}
```

## Presentation Module

```typescript
import {Module} from '@nestjs/common';
import {ControllersModule} from './rest/controllers/controllers.module';

@Module({
  imports: [ControllersModule],
  exports: [ControllersModule],
})
export class PresentationModule {}
```
