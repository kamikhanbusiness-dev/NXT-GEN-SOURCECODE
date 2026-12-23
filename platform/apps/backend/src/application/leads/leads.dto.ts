import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  ATTRIBUTION_CHANNELS,
  LEAD_SOURCES,
  LEAD_STATUSES,
  type AttributionChannel,
  type LeadSource,
  type LeadStatus,
} from '@nxtgen/shared-types';
import { PageQueryDto } from '../../shared/pagination/pagination';
import { ActivityResponse, VisitResponse } from '../visits/visits.dto';

const csv = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.split(',').filter(Boolean) : value);
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class ListLeadsQueryDto extends PageQueryDto {
  @IsOptional()
  @Transform(csv)
  @IsArray()
  @IsIn(LEAD_STATUSES, { each: true })
  @ApiPropertyOptional({ type: String, description: `comma-separated: ${LEAD_STATUSES.join(',')}` })
  status?: LeadStatus[];
  @IsOptional() @IsIn(LEAD_SOURCES) @ApiPropertyOptional({ enum: LEAD_SOURCES }) source?: LeadSource;
  @IsOptional()
  @IsIn(ATTRIBUTION_CHANNELS)
  @ApiPropertyOptional({ enum: ATTRIBUTION_CHANNELS, description: 'Where the enquiry came from' })
  channel?: AttributionChannel;
}

/** A lead the Owner adds by hand (phone call, walk-in). Same duplicate check as the website. */
export class CreateLeadDto {
  @Transform(trim) @IsString() @Length(1, 160) fullName!: string;
  @ValidateIf((o: CreateLeadDto) => !o.phone) @IsEmail() email?: string;
  @ValidateIf((o: CreateLeadDto) => !o.email) @IsString() @Length(7, 30) phone?: string;
  @IsOptional() @IsString() @MaxLength(10) postcode?: string;
  @IsOptional() @IsString() @MaxLength(5000) message?: string;
  @IsOptional() @IsUUID() serviceId?: string;
}

/** Correct contact details (status changes have their own actions). */
export class UpdateLeadDto {
  @IsInt() @Min(1) version!: number;
  @IsOptional() @Transform(trim) @IsString() @Length(1, 160) fullName?: string;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsEmail() email?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsString() @Length(7, 30) phone?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsString() @MaxLength(10) postcode?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsUUID() serviceId?: string | null;
}

export class MarkContactedDto {
  @IsInt() @Min(1) version!: number;
  /** Optional summary of the discovery call, added to the activity */
  @IsOptional() @Transform(trim) @IsString() @MaxLength(5000) note?: string;
}

export class MarkNotInterestedDto {
  @IsInt() @Min(1) version!: number;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) reason?: string;
}

export class LeadResponse {
  id!: string;
  reference!: string;
  fullName!: string;
  email!: string | null;
  phone!: string | null;
  phoneE164!: string | null;
  postcode!: string | null;
  message!: string;
  serviceId!: string | null;
  /** What the visitor chose on the website, e.g. "Servicing / maintenance" */
  serviceLabel!: string;
  @ApiProperty({ enum: LEAD_SOURCES }) source!: LeadSource;
  @ApiProperty({ enum: LEAD_STATUSES }) status!: LeadStatus;
  notInterestedReason!: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true }) attribution!: Record<string, unknown>;
  consentMarketing!: boolean;
  /** How many times this person has enquired (repeats join the open lead) */
  submissionCount!: number;
  lastSubmittedAt!: Date;
  lastContactedAt!: Date | null;
  closedAt!: Date | null;
  createdAt!: Date;
  updatedAt!: Date;
  version!: number;
}

export class LeadPageResponse {
  @ApiProperty({ type: [LeadResponse] }) items!: LeadResponse[];
  page!: number;
  pageSize!: number;
  total!: number;
  totalPages!: number;
}

export class LeadDetailResponse extends LeadResponse {
  @ApiProperty({ type: [ActivityResponse] }) activity!: ActivityResponse[];
  serviceName!: string | null;
  @ApiProperty({ type: VisitResponse, nullable: true }) visit!: VisitResponse | null;
  /** Statuses the lead can move to now */
  @ApiProperty({ enum: LEAD_STATUSES, isArray: true }) nextStatuses!: LeadStatus[];
}

export class LeadCreatedResponse extends LeadDetailResponse {
  /** attached = the same person already had an open lead, which this joined */
  @ApiProperty({ enum: ['created', 'attached'] }) outcome!: 'created' | 'attached';
}

export class LeadStatusCountsResponse {
  new!: number;
  contacted!: number;
  visit_scheduled!: number;
  not_interested!: number;
}

export class LeadScheduledResponse {
  @ApiProperty({ type: LeadResponse }) lead!: LeadResponse;
  @ApiProperty({ type: VisitResponse }) visit!: VisitResponse;
}
