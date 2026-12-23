import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, MaxLength, Min } from 'class-validator';
import {
  ATTRIBUTION_CHANNELS,
  QUOTATION_SOURCES,
  QUOTATION_STATUSES,
  type AttributionChannel,
  type QuotationAction,
  type QuotationSource,
  type QuotationStatus,
} from '@nxtgen/shared-types';
import { PageQueryDto } from '../../shared/pagination/pagination';
import { FormVersionResponse } from '../forms/forms.dto';
import { ActivityResponse, VisitResponse } from '../visits/visits.dto';

const csv = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.split(',').filter(Boolean) : value);
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class ListQuotationsQueryDto extends PageQueryDto {
  @IsOptional()
  @Transform(csv)
  @IsArray()
  @IsIn(QUOTATION_STATUSES, { each: true })
  @ApiPropertyOptional({ type: String, description: `comma-separated: ${QUOTATION_STATUSES.join(',')}` })
  status?: QuotationStatus[];
  @IsOptional() @IsUUID() serviceId?: string;
  @IsOptional() @IsIn(QUOTATION_SOURCES) @ApiPropertyOptional({ enum: QUOTATION_SOURCES }) source?: QuotationSource;
  @IsOptional()
  @IsIn(ATTRIBUTION_CHANNELS)
  @ApiPropertyOptional({ enum: ATTRIBUTION_CHANNELS, description: 'Where the enquiry came from' })
  channel?: AttributionChannel;
  /** Keyset pagination: when present, `page` is ignored and `nextCursor` is returned */
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

export class RejectQuotationDto {
  @IsInt() @Min(1) version!: number;
  /** Why it was rejected (kept on the quotation and in its activity) */
  @Transform(trim) @IsString() @Length(1, 2000) remarks!: string;
}

export class QuotationResponse {
  id!: string;
  reference!: string;
  /** website_quote = instant quote wizard (answers.estimate holds the price range); form = Form designer */
  @ApiProperty({ enum: QUOTATION_SOURCES }) source!: QuotationSource;
  formId!: string | null;
  formVersionId!: string | null;
  @ApiProperty({ enum: QUOTATION_STATUSES }) status!: QuotationStatus;
  customerName!: string;
  email!: string | null;
  phone!: string | null;
  phoneE164!: string | null;
  addressLine!: string;
  postcode!: string | null;
  serviceId!: string | null;
  message!: string;
  @ApiProperty({ type: 'object', additionalProperties: true }) answers!: Record<string, unknown>;
  @ApiProperty({ type: 'array', items: { type: 'object' } }) attachments!: unknown[];
  @ApiProperty({ type: 'object', additionalProperties: true }) attribution!: Record<string, unknown>;
  submittedAt!: Date;
  decidedAt!: Date | null;
  decidedBy!: string | null;
  rejectionRemarks!: string | null;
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
  @ApiProperty({ type: [ActivityResponse] }) activity!: ActivityResponse[];
  /** The schema the customer filled in, for rendering answers with labels */
  @ApiProperty({ type: FormVersionResponse, nullable: true }) formVersion!: FormVersionResponse | null;
  serviceName!: string | null;
  /** The visit scheduled from this quotation */
  @ApiProperty({ type: VisitResponse, nullable: true }) visit!: VisitResponse | null;
  /** Review actions available now (all three while New, none after) */
  @ApiProperty({ enum: ['schedule', 'reject', 'expire'], isArray: true }) actions!: QuotationAction[];
}

export class QuotationStatusCountsResponse {
  new!: number;
  scheduled!: number;
  rejected!: number;
  expired!: number;
}

export class QuotationScheduledResponse {
  @ApiProperty({ type: QuotationResponse }) quotation!: QuotationResponse;
  @ApiProperty({ type: VisitResponse }) visit!: VisitResponse;
}
