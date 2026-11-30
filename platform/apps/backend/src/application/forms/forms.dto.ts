import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  CONDITION_OPS,
  FIELD_MAPPINGS,
  FIELD_TYPES,
  type ConditionOp,
  type FieldMapping,
  type FieldType,
  type FormSchema,
} from '@nxtgen/shared-types';

export class FieldOptionDto {
  @IsString() @Length(1, 80) value!: string;
  @IsString() @Length(1, 200) label!: string;
}

export class FieldValidationDto {
  @IsOptional() @IsBoolean() required?: boolean;
  @IsOptional() @IsNumber() min?: number;
  @IsOptional() @IsNumber() max?: number;
  @IsOptional() @IsNumber() step?: number;
  @IsOptional() @IsInt() @Min(0) minLength?: number;
  @IsOptional() @IsInt() @Min(1) maxLength?: number;
  @IsOptional() @IsString() @MaxLength(200) pattern?: string;
  @IsOptional() @IsString() @MaxLength(200) patternMessage?: string;
  @IsOptional() @IsInt() @Min(0) minSelected?: number;
  @IsOptional() @IsInt() @Min(1) maxSelected?: number;
  /** YYYY-MM-DD or "today" */
  @IsOptional() @Matches(/^(today|\d{4}-\d{2}-\d{2})$/) minDate?: string;
  @IsOptional() @Matches(/^(today|\d{4}-\d{2}-\d{2})$/) maxDate?: string;
  @IsOptional() @IsInt() @Min(1) maxFiles?: number;
  @IsOptional() @IsNumber() @Min(0.1) maxFileSizeMb?: number;
  @IsOptional() @IsArray() @IsString({ each: true }) accept?: string[];
}

export class ConditionRuleDto {
  @Matches(/^[a-z][a-z0-9_]{0,62}$/) field!: string;
  @IsIn(CONDITION_OPS) @ApiProperty({ enum: CONDITION_OPS }) op!: ConditionOp;
  /** string | number | boolean | array */
  @IsOptional()
  @ApiPropertyOptional({
    oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }, { type: 'array', items: { type: 'string' } }],
  })
  value?: string | number | boolean | (string | number)[];
}

export class FieldConditionsDto {
  @IsIn(['all', 'any']) mode!: 'all' | 'any';
  @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => ConditionRuleDto) rules!: ConditionRuleDto[];
}

export class CreateFormDto {
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/) @MaxLength(60) key!: string;
  @IsString() @Length(1, 120) name!: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsString() @MaxLength(500) successMessage?: string;
}

export class UpdateFormDto extends PartialType(OmitType(CreateFormDto, ['key'] as const)) {
  @IsInt() @Min(1) version!: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateFieldDto {
  /** snake_case machine name; stored answers are keyed by it */
  @Matches(/^[a-z][a-z0-9_]{0,62}$/, { message: 'key must be snake_case and start with a letter' }) key!: string;
  @IsString() @Length(1, 200) label!: string;
  @IsIn(FIELD_TYPES) @ApiProperty({ enum: FIELD_TYPES }) type!: FieldType;
  @IsOptional() @IsString() @MaxLength(200) placeholder?: string;
  @IsOptional() @IsString() @MaxLength(500) helpText?: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => FieldOptionDto)
  options?: FieldOptionDto[];
  @IsOptional() @ValidateNested() @Type(() => FieldValidationDto) validation?: FieldValidationDto;
  @IsOptional() @ValidateNested() @Type(() => FieldConditionsDto) conditions?: FieldConditionsDto | null;
  @IsOptional()
  @IsIn([...FIELD_MAPPINGS, null])
  @ApiPropertyOptional({ enum: FIELD_MAPPINGS, nullable: true })
  mapsTo?: FieldMapping | null;
  @IsOptional() @IsIn(['full', 'half']) width?: 'full' | 'half';
  @IsOptional() @IsInt() sortOrder?: number;
  @IsOptional() @IsBoolean() isPublished?: boolean;
}

export class UpdateFieldDto extends PartialType(CreateFieldDto) {
  @IsInt() @Min(1) version!: number;
}

export class PublishFormDto {
  /** Shown in version history */
  @IsOptional() @IsString() @MaxLength(500) changelog?: string;
  /** quotation_forms.version, guards against publishing a form someone else is editing */
  @IsInt() @Min(1) version!: number;
}

export class ValidatePreviewDto {
  @IsObject() answers!: Record<string, unknown>;
}

export class SubmitFormDto {
  /** The version the visitor saw (PublishedForm.versionId) */
  @IsUUID() versionId!: string;
  @IsObject() answers!: Record<string, unknown>;
  /** Honeypot: must be empty */
  @IsOptional() @IsString() website?: string;
  /** Epoch ms when the form was rendered (spam time-trap) */
  @IsOptional() @IsInt() startedAt?: number;
  /** Cloudflare Turnstile token when enabled */
  @IsOptional() @IsString() @MaxLength(4096) captchaToken?: string;
  /** utm_*, referrer, landing_path, gclid */
  @IsOptional() @IsObject() attribution?: Record<string, string>;
  /** Optional discount code for the estimate */
  @IsOptional() @Matches(/^[A-Za-z0-9_-]{3,32}$/) discountCode?: string;
}

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export class FormResponse {
  id!: string;
  key!: string;
  name!: string;
  description!: string;
  successMessage!: string;
  currentVersionId!: string | null;
  isActive!: boolean;
  createdAt!: Date;
  updatedAt!: Date;
  version!: number;
}

export class FormSummaryResponse extends FormResponse {
  fieldCount!: number;
  latestVersionNo!: number | null;
}

export class FormFieldResponse {
  id!: string;
  formId!: string;
  key!: string;
  label!: string;
  @ApiProperty({ enum: FIELD_TYPES }) type!: FieldType;
  placeholder!: string;
  helpText!: string;
  @ApiProperty({ type: [FieldOptionDto] }) options!: FieldOptionDto[];
  validation!: FieldValidationDto;
  conditions!: FieldConditionsDto | null;
  @ApiProperty({ enum: FIELD_MAPPINGS, nullable: true }) mapsTo!: FieldMapping | null;
  @ApiProperty({ enum: ['full', 'half'] }) width!: 'full' | 'half';
  sortOrder!: number;
  isPublished!: boolean;
  version!: number;
  /** True when the key appears in a published version (cannot be renamed or deleted) */
  keyLocked!: boolean;
}

export class FormDetailResponse extends FormResponse {
  @ApiProperty({ type: [FormFieldResponse] }) fields!: FormFieldResponse[];
  /** Working copy differs from the current published version */
  hasUnpublishedChanges!: boolean;
  latestVersionNo!: number | null;
}

export class FormVersionResponse {
  id!: string;
  formId!: string;
  versionNo!: number;
  @ApiProperty({ type: 'object', additionalProperties: true, description: 'FormSchema (see @nxtgen/shared-types)' })
  schema!: FormSchema;
  checksum!: string;
  changelog!: string;
  publishedAt!: Date;
  publishedBy!: string | null;
}

export class PublishedFormResponse {
  formId!: string;
  versionId!: string;
  publishedAt!: string;
  @ApiProperty({ type: 'object', additionalProperties: true, description: 'FormSchema (see @nxtgen/shared-types)' })
  schema!: FormSchema;
}

export class PreviewValidationResponse {
  valid!: boolean;
  @ApiProperty({ type: 'object', additionalProperties: true }) values!: Record<string, unknown>;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'array', items: { type: 'string' } } }) errors!: Record<
    string,
    string[]
  >;
  unknownKeys!: string[];
}

export class SubmissionReceiptResponse {
  reference!: string;
  message!: string;
  /** Indicative estimate (minor units) when the selected service has pricing */
  estimateMinor!: number | null;
  currency!: string;
}
