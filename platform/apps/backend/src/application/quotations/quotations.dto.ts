import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { JobStage } from '@nxtgen/shared-types';
import { AppointmentResponse } from '../bookings/bookings.dto';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  QUOTATION_STATUSES,
  type QuotationStatus,
  QUOTATION_CHANNELS,
  type QuotationChannel,
} from '@nxtgen/shared-types';
import { PageQueryDto } from '../../shared/pagination/pagination';
import { ActivityNoteResponse, LeadResponse } from '../leads/leads.dto';
import { FormVersionResponse } from '../forms/forms.dto';

const csv = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.split(',').filter(Boolean) : value);

export class ListQuotationsQueryDto extends PageQueryDto {
  @IsOptional()
  @Transform(csv)
  @IsArray()
  @IsIn(QUOTATION_STATUSES, { each: true })
  @ApiPropertyOptional({ type: String, description: `comma-separated: ${QUOTATION_STATUSES.join(',')}` })
  status?: QuotationStatus[];
  @IsOptional() @IsUUID() serviceId?: string;
  /** Comma-separated channels, e.g. website_quote,phone */
  @IsOptional()
  @Transform(csv)
  @IsArray()
  @IsIn(QUOTATION_CHANNELS, { each: true })
  @ApiPropertyOptional({ type: String, description: `comma-separated: ${QUOTATION_CHANNELS.join(',')}` })
  channel?: QuotationChannel[];
  /** admin user id or "unassigned" */
  @IsOptional() @IsString() assignedTo?: string;
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  /** Keyset pagination: when present, `page` is ignored and `nextCursor` is returned */
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

export class ChangeQuotationStatusDto {
  @IsIn(QUOTATION_STATUSES) @ApiProperty({ enum: QUOTATION_STATUSES }) status!: QuotationStatus;
  @IsInt() @Min(1) version!: number;
  /** YYYY-MM-DD, used when moving to `quoted` */
  @IsOptional() @IsDateString() validUntil?: string;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

export class AssignQuotationDto {
  @IsInt() @Min(1) version!: number;
  @ValidateIf((_, v) => v !== null) @IsUUID() assignedTo!: string | null;
}

export class QuotationLineInputDto {
  @IsUUID() pricingId!: string;
  @IsOptional() @IsNumber() @Min(0.01) @Max(10000) quantity?: number;
  @IsOptional() @IsString() @Length(1, 300) description?: string;
}

/** Replace the priced lines (re-priced at today's prices, new snapshot) */
export class SetQuotationItemsDto {
  @IsInt() @Min(1) version!: number;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => QuotationLineInputDto)
  items!: QuotationLineInputDto[];
  @IsOptional() @IsString() @MaxLength(32) discountCode?: string;
}

export class RepriceQuotationDto {
  @IsInt() @Min(1) version!: number;
}

export class BulkQuotationStatusDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsUUID('all', { each: true }) ids!: string[];
  @IsIn(QUOTATION_STATUSES) @ApiProperty({ enum: QUOTATION_STATUSES }) status!: QuotationStatus;
}

// ---------------------------------------------------------------------------

export class QuotationItemResponse {
  id!: string;
  serviceId!: string | null;
  pricingId!: string | null;
  description!: string;
  quantity!: number;
  unit!: string;
  unitAmountMinor!: number;
  discountMinor!: number;
  lineTotalMinor!: number;
  /** Frozen pricing at quote time */
  @ApiProperty({ type: 'object', additionalProperties: true }) snapshot!: unknown;
  sortOrder!: number;
}

export class QuotationResponse {
  id!: string;
  reference!: string;
  formId!: string | null;
  formVersionId!: string | null;
  leadId!: string | null;
  serviceId!: string | null;
  areaId!: string | null;
  @ApiProperty({ enum: QUOTATION_STATUSES }) status!: QuotationStatus;
  @ApiProperty({ enum: QUOTATION_CHANNELS }) channel!: QuotationChannel;
  customerName!: string;
  email!: string | null;
  phone!: string | null;
  postcode!: string | null;
  message!: string;
  @ApiProperty({ type: 'object', additionalProperties: true }) answers!: Record<string, unknown>;
  @ApiProperty({ type: 'array', items: { type: 'object' } }) attachments!: unknown[];
  currency!: string;
  subtotalMinor!: number;
  discountMinor!: number;
  totalMinor!: number;
  validUntil!: string | null;
  assignedTo!: string | null;
  attribution!: Record<string, unknown>;
  submittedAt!: Date;
  quotedAt!: Date | null;
  decidedAt!: Date | null;
  createdAt!: Date;
  updatedAt!: Date;
  version!: number;
}

export class QuotationPageResponse {
  @ApiProperty({ type: [QuotationResponse] }) items!: QuotationResponse[];
  page?: number;
  pageSize?: number;
  total?: number;
  totalPages?: number;
  /** Present for cursor pagination */
  nextCursor?: string | null;
}

export class QuotationDetailResponse extends QuotationResponse {
  @ApiProperty({ type: [QuotationItemResponse] }) items!: QuotationItemResponse[];
  @ApiProperty({ type: [ActivityNoteResponse] }) activity!: ActivityNoteResponse[];
  /** The schema the customer filled in, for rendering answers with labels */
  formVersion!: FormVersionResponse | null;
  lead!: LeadResponse | null;
  /** Jobs booked to carry this quotation out (BUSINESS-RULES #20), newest first */
  @ApiProperty({ type: [AppointmentResponse] }) appointments!: AppointmentResponse[];
  /** Where the job stands once accepted; null before acceptance */
  @ApiProperty({ enum: ['to_schedule', 'scheduled', 'completed'], nullable: true }) jobStage!: JobStage | null;
  /** Allowed next statuses */
  @ApiProperty({ enum: QUOTATION_STATUSES, isArray: true }) nextStatuses!: QuotationStatus[];
}

export class BulkResultResponse {
  succeeded!: string[];
  @ApiProperty({
    type: 'array',
    items: { type: 'object', properties: { id: { type: 'string' }, error: { type: 'object' } } },
  })
  failed!: { id: string; error: { code: string; message: string } }[];
}

/** Staff start a quotation for a lead (phone call, walk-in…); priced afterwards with the items editor. */
export class CreateLeadQuotationDto {
  /** Defaults to the lead's service. */
  @IsOptional() @IsUUID() serviceId?: string;
  /** What the customer asked for, in the team's words. */
  @IsOptional() @IsString() @MaxLength(4000) message?: string;
}
