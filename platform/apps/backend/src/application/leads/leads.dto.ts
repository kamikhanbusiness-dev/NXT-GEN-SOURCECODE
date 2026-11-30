import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { LEAD_SOURCES, LEAD_STATUSES, type LeadSource, type LeadStatus } from '@nxtgen/shared-types';
import { PageQueryDto } from '../../shared/pagination/pagination';

const csv = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.split(',').filter(Boolean) : value);

export class ListLeadsQueryDto extends PageQueryDto {
  /** Comma-separated statuses */
  @IsOptional()
  @Transform(csv)
  @IsArray()
  @IsIn(LEAD_STATUSES, { each: true })
  @ApiPropertyOptional({ type: String, description: `comma-separated: ${LEAD_STATUSES.join(',')}` })
  status?: LeadStatus[];
  @IsOptional() @IsIn(LEAD_SOURCES) @ApiPropertyOptional({ enum: LEAD_SOURCES }) source?: LeadSource;
  /** admin user id or "unassigned" */
  @IsOptional() @IsString() assignedTo?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100) minScore?: number;
}

export class CreateLeadDto {
  @IsString() @Length(1, 160) fullName!: string;
  @ValidateIf((o: CreateLeadDto) => !o.phone) @IsEmail() email?: string;
  @ValidateIf((o: CreateLeadDto) => !o.email) @IsString() @Length(7, 30) phone?: string;
  @IsOptional() @IsString() @MaxLength(10) postcode?: string;
  @IsOptional() @IsString() @MaxLength(5000) message?: string;
  @IsOptional() @IsIn(LEAD_SOURCES) @ApiPropertyOptional({ enum: LEAD_SOURCES }) source?: LeadSource;
  @IsOptional() @IsUUID() serviceId?: string;
}

export class UpdateLeadDto {
  @IsInt() @Min(1) version!: number;
  @IsOptional() @IsIn(LEAD_STATUSES) @ApiPropertyOptional({ enum: LEAD_STATUSES }) status?: LeadStatus;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsUUID() assignedTo?: string | null;
  @IsOptional() @IsInt() @Min(0) @Max(100) score?: number;
  @IsOptional() @IsString() @MaxLength(500) lostReason?: string;
}

export class AddNoteDto {
  @IsString() @Length(1, 5000) body!: string;
  @IsOptional() @IsIn(['note', 'call', 'email']) kind?: 'note' | 'call' | 'email';
}

export class LeadResponse {
  id!: string;
  fullName!: string;
  email!: string | null;
  phone!: string | null;
  phoneE164!: string | null;
  postcode!: string | null;
  message!: string;
  @ApiProperty({ enum: LEAD_SOURCES }) source!: LeadSource;
  attribution!: Record<string, unknown>;
  @ApiProperty({ enum: LEAD_STATUSES }) status!: LeadStatus;
  score!: number;
  assignedTo!: string | null;
  duplicateOfId!: string | null;
  serviceId!: string | null;
  areaId!: string | null;
  submissionCount!: number;
  lastSubmittedAt!: Date;
  lastContactedAt!: Date | null;
  convertedQuotationId!: string | null;
  convertedAppointmentId!: string | null;
  createdAt!: Date;
  updatedAt!: Date;
  version!: number;
}

export class ActivityNoteResponse {
  id!: string;
  kind!: string;
  body!: string;
  meta!: Record<string, unknown>;
  authorId!: string | null;
  authorName!: string | null;
  createdAt!: Date;
}
