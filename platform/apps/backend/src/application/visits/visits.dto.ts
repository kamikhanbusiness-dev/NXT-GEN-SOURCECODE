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
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  LOST_REASONS,
  MANUAL_ACTIVITY_KINDS,
  MAX_JOB_VALUE_PENCE,
  VISIT_OUTCOMES,
  type LostReason,
  type VisitOutcome,
  SALES_ACTIVITY_KINDS,
  VISIT_SOURCES,
  VISIT_STATUSES,
  type ManualActivityKind,
  type SalesActivityKind,
  type VisitSource,
  type VisitStatus,
} from '@nxtgen/shared-types';
import { PageQueryDto } from '../../shared/pagination/pagination';

const csv = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.split(',').filter(Boolean) : value);
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// ---------------------------------------------------------------- activity (shared by quotations, leads, visits)

export class AddActivityDto {
  @Transform(trim) @IsString() @Length(1, 5000) body!: string;
  /** note (default), call or email. Workers may only add notes to their visits. */
  @IsOptional()
  @IsIn(MANUAL_ACTIVITY_KINDS)
  @ApiPropertyOptional({ enum: MANUAL_ACTIVITY_KINDS })
  kind?: ManualActivityKind;
}

export class ActivityResponse {
  id!: string;
  @ApiProperty({ enum: SALES_ACTIVITY_KINDS }) kind!: SalesActivityKind;
  body!: string;
  @ApiProperty({ type: 'object', additionalProperties: true }) meta!: Record<string, unknown>;
  authorId!: string | null;
  /** null = written by the system (or by someone a worker can't see) */
  authorName!: string | null;
  createdAt!: Date;
}

// ---------------------------------------------------------------- scheduling (from a quotation or a lead)

export class ScheduleVisitDto {
  /** Version of the quotation / lead being scheduled */
  @IsInt() @Min(1) version!: number;
  /** YYYY-MM-DD (London), today or later */
  @Matches(DATE, { message: 'Use the format YYYY-MM-DD' }) dueDate!: string;
  /** HH:MM, optional arrival time */
  @IsOptional() @ValidateIf((_, v) => v !== null) @Matches(TIME, { message: 'Use the format HH:MM' }) dueTime?:
    string | null;
  /** A Worker or an Owner */
  @IsUUID() assigneeId!: string;
  /** Instructions for the assignee */
  @IsOptional() @Transform(trim) @IsString() @MaxLength(4000) brief?: string;
  /** Overrides the address taken from the quotation */
  @IsOptional() @Transform(trim) @IsString() @MaxLength(300) addressLine?: string;
}

// ---------------------------------------------------------------- visits

export class ListVisitsQueryDto extends PageQueryDto {
  /** Comma-separated: scheduled,done */
  @IsOptional()
  @Transform(csv)
  @IsArray()
  @IsIn(VISIT_STATUSES, { each: true })
  @ApiPropertyOptional({ type: String, description: `comma-separated: ${VISIT_STATUSES.join(',')}` })
  status?: VisitStatus[];
  /** Owners only: a team member's id. Ignored for workers (they always see their own). */
  @IsOptional() @IsUUID() assignedTo?: string;
  /** Shortcut views (London dates): overdue, today, upcoming (after today) */
  @IsOptional()
  @IsIn(['overdue', 'today', 'upcoming'])
  @ApiPropertyOptional({ enum: ['overdue', 'today', 'upcoming'] })
  view?: 'overdue' | 'today' | 'upcoming';
  @IsOptional() @Matches(DATE) from?: string;
  @IsOptional() @Matches(DATE) to?: string;
  /** Done visits by outcome, comma-separated: won,lost,no_decision,none (none = not recorded yet) */
  @IsOptional()
  @Transform(csv)
  @IsArray()
  @IsIn([...VISIT_OUTCOMES, 'none'], { each: true })
  @ApiPropertyOptional({ type: String, description: `comma-separated: ${[...VISIT_OUTCOMES, 'none'].join(',')}` })
  outcome?: (VisitOutcome | 'none')[];
}

/** Owner edits while the visit is Scheduled: reschedule, reassign, or correct details. */
export class UpdateVisitDto {
  @IsInt() @Min(1) version!: number;
  @IsOptional() @Matches(DATE, { message: 'Use the format YYYY-MM-DD' }) dueDate?: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @Matches(TIME, { message: 'Use the format HH:MM' }) dueTime?:
    string | null;
  @IsOptional() @IsUUID() assigneeId?: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(4000) brief?: string;
  @IsOptional() @Transform(trim) @IsString() @Length(1, 160) customerName?: string;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsString() @Length(7, 30) phone?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsEmail() email?: string | null;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(300) addressLine?: string;
  @IsOptional() @ValidateIf((_, v) => v !== null && v !== '') @IsString() @MaxLength(10) postcode?: string | null;
}

export class CompleteVisitDto {
  @IsInt() @Min(1) version!: number;
  /** What happened on site */
  @Transform(trim) @IsString() @Length(1, 5000) remarks!: string;
}

/** Owner: what the customer decided after a done visit. Can be changed later; null clears it. */
export class RecordOutcomeDto {
  @IsInt() @Min(1) version!: number;
  @ValidateIf((_, v) => v !== null)
  @IsIn(VISIT_OUTCOMES)
  @ApiProperty({ enum: VISIT_OUTCOMES, nullable: true })
  outcome!: VisitOutcome | null;
  /** Required when won: the agreed price in pence */
  @ValidateIf((o: RecordOutcomeDto) => o.outcome === 'won')
  @IsInt({ message: 'Enter the job value' })
  @Min(0)
  @Max(MAX_JOB_VALUE_PENCE)
  jobValuePence?: number;
  /** Required when lost */
  @ValidateIf((o: RecordOutcomeDto) => o.outcome === 'lost')
  @IsIn(LOST_REASONS, { message: 'Pick a reason' })
  @ApiPropertyOptional({ enum: LOST_REASONS })
  lostReason?: LostReason;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) note?: string;
}

export class VisitResponse {
  id!: string;
  reference!: string;
  @ApiProperty({ enum: VISIT_SOURCES }) sourceType!: VisitSource;
  /** The quotation or lead it was scheduled from */
  sourceId!: string;
  quotationId!: string | null;
  leadId!: string | null;
  /** YYYY-MM-DD */
  dueDate!: string;
  /** HH:MM */
  dueTime!: string | null;
  assignedTo!: string;
  assigneeName!: string | null;
  @ApiProperty({ enum: VISIT_STATUSES }) status!: VisitStatus;
  /** Scheduled and due before today (London) */
  overdue!: boolean;
  brief!: string;
  customerName!: string;
  phone!: string | null;
  email!: string | null;
  addressLine!: string;
  postcode!: string | null;
  serviceId!: string | null;
  serviceLabel!: string;
  completionRemarks!: string | null;
  completedAt!: Date | null;
  completedBy!: string | null;
  scheduledBy!: string | null;
  @ApiProperty({ enum: VISIT_OUTCOMES, nullable: true }) outcome!: VisitOutcome | null;
  /** Agreed price in pence, when won */
  jobValuePence!: number | null;
  @ApiProperty({ enum: LOST_REASONS, nullable: true }) lostReason!: LostReason | null;
  outcomeNote!: string;
  outcomeAt!: Date | null;
  outcomeBy!: string | null;
  createdAt!: Date;
  updatedAt!: Date;
  version!: number;
}

export class VisitSourceSummary {
  @ApiProperty({ enum: VISIT_SOURCES }) type!: VisitSource;
  id!: string;
  reference!: string;
  status!: string;
}

export class VisitDetailResponse extends VisitResponse {
  @ApiProperty({ type: [ActivityResponse] }) activity!: ActivityResponse[];
  /** Owners only (null for workers, who don't see quotations or leads) */
  @ApiProperty({ type: VisitSourceSummary, nullable: true }) source!: VisitSourceSummary | null;
  /** What the signed-in user may do */
  canEdit!: boolean;
  canComplete!: boolean;
  /** Owner, visit done: may record or change won / lost */
  canRecordOutcome!: boolean;
}

export class VisitPageResponse {
  @ApiProperty({ type: [VisitResponse] }) items!: VisitResponse[];
  page!: number;
  pageSize!: number;
  total!: number;
  totalPages!: number;
}

export class VisitCountsResponse {
  scheduled!: number;
  done!: number;
  overdue!: number;
  today!: number;
}

export class AssigneeResponse {
  id!: string;
  fullName!: string;
  email!: string;
  /** worker, admin or super_admin */
  roleKey!: string;
}
