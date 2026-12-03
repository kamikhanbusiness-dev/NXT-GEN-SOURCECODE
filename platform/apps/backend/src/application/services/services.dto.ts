import { ApiProperty, ApiPropertyOptional, PartialType, OmitType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PRICE_UNITS, SCENE_NAMES, SERVICE_STATUSES, type PriceUnit, type ServiceStatus } from '@nxtgen/shared-types';
import { PageQueryDto } from '../../shared/pagination/pagination';

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const toBool = ({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value);

export class MediaDto {
  @IsUrl({ require_tld: false }) url!: string;
  @IsString() @MaxLength(200) alt: string = '';
  @IsIn(['image', 'video']) kind: 'image' | 'video' = 'image';
}

export class ListServicesQueryDto extends PageQueryDto {
  @IsOptional()
  @IsIn(SERVICE_STATUSES)
  @ApiPropertyOptional({ enum: SERVICE_STATUSES })
  status?: ServiceStatus;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @Transform(toBool) @IsBoolean() featured?: boolean;
  @IsOptional() @Transform(toBool) @IsBoolean() includeDeleted?: boolean;
}

export class CreateServiceDto {
  @IsString() @Length(2, 120) name!: string;
  /** Generated from the name when omitted */
  @IsOptional()
  @Matches(SLUG, { message: 'slug must be lowercase words separated by hyphens' })
  @MaxLength(80)
  slug?: string;
  @IsOptional() @IsUUID() categoryId?: string | null;
  @IsOptional() @IsString() @MaxLength(300) summary?: string;
  @IsOptional() @IsString() @MaxLength(20000) description?: string;
  /** Built-in illustration shown next to this service on the website */
  @IsOptional() @IsIn(SCENE_NAMES) @ApiPropertyOptional({ enum: SCENE_NAMES }) scene?: (typeof SCENE_NAMES)[number];
  /** lucide icon name */
  @IsOptional() @IsString() @MaxLength(60) icon?: string | null;
  @IsOptional() @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => MediaDto) media?: MediaDto[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(160, { each: true })
  benefits?: string[];
  @IsOptional() @IsObject() seo?: Record<string, unknown>;
  @IsOptional() @IsBoolean() isFeatured?: boolean;
  @IsOptional() @IsIn(['draft', 'active'] as const) @ApiPropertyOptional({ enum: ['draft', 'active'] }) status?:
    'draft' | 'active';
  @IsOptional() @IsInt() sortOrder?: number;
}

export class UpdateServiceDto extends PartialType(OmitType(CreateServiceDto, ['status'] as const)) {
  /** Current version (optimistic locking) */
  @IsInt() @Min(1) version!: number;
}

export class ChangeServiceStatusDto {
  @IsIn(SERVICE_STATUSES) @ApiProperty({ enum: SERVICE_STATUSES }) status!: ServiceStatus;
  @IsInt() @Min(1) version!: number;
  /** Deactivate even with new quotations or scheduled visits (role ≥ admin) */
  @IsOptional() @IsBoolean() force?: boolean;
}

export class DeleteServiceDto {
  @IsInt() @Min(1) version!: number;
  @IsOptional() @IsBoolean() force?: boolean;
}

export class ReorderItemDto {
  @IsUUID() id!: string;
  @IsInt() sortOrder!: number;
}
export class ReorderDto {
  @IsArray() @ArrayMaxSize(500) @ValidateNested({ each: true }) @Type(() => ReorderItemDto) items!: ReorderItemDto[];
}

// ---------------------------------------------------------------------------
// Pricing
// ---------------------------------------------------------------------------

export class CreatePricingTierDto {
  @Matches(/^[a-z0-9_-]+$/) @MaxLength(40) tierCode!: string;
  @IsString() @Length(1, 80) name!: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @Matches(/^[A-Z]{3}$/) currency?: string;
  @IsOptional() @IsIn(PRICE_UNITS) @ApiPropertyOptional({ enum: PRICE_UNITS }) unit?: PriceUnit;
  /** Price in minor units (pence) */
  @IsInt() @Min(0) @Max(100_000_000) amountMinor!: number;
  @IsOptional() @IsInt() @Min(0) @Max(100_000_000) maxAmountMinor?: number | null;
  @IsOptional() @IsNumber() @Min(0.01) minQuantity?: number;
  @IsOptional() @IsArray() @IsString({ each: true }) @ArrayMaxSize(12) features?: string[];
  @IsOptional() @IsBoolean() isDefault?: boolean;
  @IsOptional() @IsInt() sortOrder?: number;
  /** Defaults to now. A future date schedules the price. */
  @IsOptional() @IsDateString() effectiveFrom?: string;
  @IsOptional() @IsDateString() effectiveTo?: string | null;
}

export class UpdatePricingTierDto extends PartialType(OmitType(CreatePricingTierDto, ['tierCode'] as const)) {
  @IsInt() @Min(1) version!: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

/** Schedule a price change: ends the current row at `effectiveFrom` and inserts the new one, atomically. */
export class SchedulePriceChangeDto {
  @IsInt() @Min(0) amountMinor!: number;
  @IsOptional() @IsInt() @Min(0) maxAmountMinor?: number | null;
  @IsDateString() effectiveFrom!: string;
  @IsInt() @Min(1) version!: number;
}

export class CreateDiscountDto {
  @IsOptional() @IsUUID() serviceId?: string | null;
  @IsOptional() @IsUUID() pricingId?: string | null;
  @IsString() @Length(1, 120) name!: string;
  /** Leave empty for automatic discounts */
  @IsOptional() @Matches(/^[A-Z0-9_-]{3,32}$/) code?: string | null;
  @IsIn(['percent', 'fixed']) kind!: 'percent' | 'fixed';
  /** percent: (0,100]; fixed: minor units */
  @IsNumber() @Min(0.01) value!: number;
  @IsDateString() validFrom!: string;
  @IsOptional() @IsDateString() validTo?: string | null;
  @IsOptional() @IsInt() @Min(-100) @Max(100) priority?: number;
  @IsOptional() @IsBoolean() stackable?: boolean;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
export class UpdateDiscountDto extends PartialType(CreateDiscountDto) {}

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export class ServiceResponse {
  id!: string;
  categoryId!: string | null;
  slug!: string;
  name!: string;
  summary!: string;
  description!: string;
  icon!: string | null;
  media!: MediaDto[];
  benefits!: string[];
  seo!: Record<string, unknown>;
  isFeatured!: boolean;
  @ApiProperty({ enum: SERVICE_STATUSES }) status!: ServiceStatus;
  sortOrder!: number;
  createdAt!: Date;
  updatedAt!: Date;
  deletedAt!: Date | null;
  version!: number;
}

export class ServicePageResponse {
  @ApiProperty({ type: [ServiceResponse] }) items!: ServiceResponse[];
  page!: number;
  pageSize!: number;
  total!: number;
  totalPages!: number;
}

export class PricingTierResponse {
  id!: string;
  serviceId!: string;
  tierCode!: string;
  name!: string;
  description!: string;
  currency!: string;
  @ApiProperty({ enum: PRICE_UNITS }) unit!: PriceUnit;
  amountMinor!: number;
  maxAmountMinor!: number | null;
  minQuantity!: number;
  features!: string[];
  isDefault!: boolean;
  isActive!: boolean;
  sortOrder!: number;
  effectiveFrom!: Date;
  effectiveTo!: Date | null;
  version!: number;
}

export class DiscountResponse {
  id!: string;
  serviceId!: string | null;
  pricingId!: string | null;
  name!: string;
  code!: string | null;
  @ApiProperty({ enum: ['percent', 'fixed'] }) kind!: 'percent' | 'fixed';
  value!: number;
  validFrom!: Date;
  validTo!: Date | null;
  priority!: number;
  stackable!: boolean;
  isActive!: boolean;
}

export class DiscountWithWarningsResponse extends DiscountResponse {
  /** Other non-stackable discounts competing in the same scope and period */
  @ApiProperty({ type: [DiscountResponse] }) conflicts!: DiscountResponse[];
}
