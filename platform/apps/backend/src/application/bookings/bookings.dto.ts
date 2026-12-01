import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsObject,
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
import { APPOINTMENT_STATUSES, type AppointmentStatus } from '@nxtgen/shared-types';
import { PageQueryDto } from '../../shared/pagination/pagination';

const csv = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.split(',').filter(Boolean) : value);

export class AvailabilityQueryDto {
  /** Service id or slug */
  @IsString() @MaxLength(80) service!: string;
  @IsDateString() from!: string;
  @IsDateString() to!: string;
  /** Visitor's IANA timezone for `localStart` labels */
  @IsOptional() @IsString() @MaxLength(64) tz?: string;
}

export class BookAppointmentDto {
  @IsUUID() slotId!: string;
  /** Service id or slug */
  @IsString() @MaxLength(80) service!: string;
  @IsString() @Length(1, 160) customerName!: string;
  @ValidateIf((o: BookAppointmentDto) => !o.phone) @IsEmail() email?: string;
  @ValidateIf((o: BookAppointmentDto) => !o.email) @IsString() @Length(7, 30) phone?: string;
  @IsOptional() @IsString() @MaxLength(10) postcode?: string;
  @IsOptional() @IsString() @MaxLength(300) addressLine?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
  /** Customer's IANA timezone, e.g. Europe/London */
  @IsOptional() @IsString() @MaxLength(64) timezone?: string;
  @IsOptional() @IsString() website?: string;
  @IsOptional() @IsInt() startedAt?: number;
  @IsOptional() @IsString() @MaxLength(4096) captchaToken?: string;
  @IsOptional() @IsObject() attribution?: Record<string, string>;
}

export class ManageBookingDto {
  /** Token from the confirmation email */
  @IsString() @Length(16, 128) token!: string;
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

export class PublicRescheduleDto extends ManageBookingDto {
  @IsUUID() slotId!: string;
}

export class ListAppointmentsQueryDto extends PageQueryDto {
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @IsOptional()
  @Transform(csv)
  @IsArray()
  @IsIn(APPOINTMENT_STATUSES, { each: true })
  @ApiPropertyOptional({ type: String, description: 'comma-separated statuses' })
  status?: AppointmentStatus[];
}

/** Book the job for an accepted quotation (admin). */
export class ScheduleJobDto {
  /** The quotation's current version (optimistic locking). */
  @IsInt() @Min(1) version!: number;
  @IsUUID() slotId!: string;
  /** Service for the job; defaults to the quotation's service. */
  @IsOptional() @IsUUID() serviceId?: string;
  /** Visible to the team on the job (access, parking, parts to bring…). */
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}

export class AdminCancelDto {
  @IsInt() @Min(1) version!: number;
  @IsString() @Length(1, 500) reason!: string;
}

export class AdminRescheduleDto {
  @IsInt() @Min(1) version!: number;
  @IsUUID() slotId!: string;
  /** Required when inside the cutoff window */
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

export class AdminAppointmentStatusDto {
  @IsInt() @Min(1) version!: number;
  @IsIn(['confirmed', 'completed', 'no_show'])
  @ApiProperty({ enum: ['confirmed', 'completed', 'no_show'] })
  status!: 'confirmed' | 'completed' | 'no_show';
}

export class GenerateSlotsDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) fromDate!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) toDate!: string;
  /** ISO weekdays 1=Mon … 7=Sun */
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  weekdays!: number[];
  /** Local wall-clock start times, HH:mm */
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(24) @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { each: true }) times!: string[];
  @IsInt() @Min(15) @Max(720) durationMinutes!: number;
  @IsOptional() @IsString() timezone?: string;
  @IsOptional() @Matches(/^[a-z0-9_-]+$/) resourceKey?: string;
  @IsOptional() @IsUUID() serviceId?: string | null;
  @IsOptional() @IsInt() @Min(1) @Max(50) capacity?: number;
}

export class SlotQueryDto {
  @IsDateString() from!: string;
  @IsDateString() to!: string;
}

export class BlockSlotDto {
  @IsBoolean() blocked!: boolean;
}

export class SlotResponse {
  id!: string;
  resourceKey!: string;
  serviceId!: string | null;
  startsAt!: Date;
  endsAt!: Date;
  timezone!: string;
  capacity!: number;
  bookedCount!: number;
  isBlocked!: boolean;
}

export class PublicSlotResponse {
  id!: string;
  startsAt!: string;
  endsAt!: string;
  /** Formatted in the requested timezone, e.g. "Tue 2 Dec, 09:00" */
  localStart!: string;
  timezone!: string;
  remaining!: number;
}

export class AppointmentResponse {
  id!: string;
  reference!: string;
  /** The lead this job belongs to */
  leadId!: string | null;
  /** The accepted quotation this job carries out, when booked from one */
  quotationId!: string | null;
  serviceId!: string;
  slotId!: string | null;
  startsAt!: Date;
  endsAt!: Date;
  customerTimezone!: string;
  @ApiProperty({ enum: APPOINTMENT_STATUSES }) status!: AppointmentStatus;
  customerName!: string;
  email!: string | null;
  phone!: string | null;
  postcode!: string | null;
  version!: number;
}

export class BookingReceiptResponse {
  reference!: string;
  startsAt!: string;
  endsAt!: string;
  localStart!: string;
  timezone!: string;
  /** Secret for self-service cancel/reschedule. Shown once, emailed to the customer */
  manageToken!: string;
}
