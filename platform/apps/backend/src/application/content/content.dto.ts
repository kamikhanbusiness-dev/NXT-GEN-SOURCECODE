import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  AREA_KINDS,
  PUBLISH_STATUSES,
  REVIEW_STATUSES,
  type AreaKind,
  type PublishStatus,
  type ReviewStatus,
} from '@nxtgen/shared-types';
import { PageQueryDto } from '../../shared/pagination/pagination';

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const toBool = ({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value);

/** Query for every generic content list: page/search/sort + optional filters. */
export class ContentListQueryDto extends PageQueryDto {
  @IsOptional() @Transform(toBool) @IsBoolean() includeDeleted?: boolean;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsUUID() serviceId?: string;
  @IsOptional() @IsUUID() parentId?: string;
  @IsOptional() @IsUUID() pageId?: string;
  @IsOptional() @IsString() @MaxLength(20) status?: string;
  @IsOptional() @Transform(toBool) @IsBoolean() isPublished?: boolean;
  @IsOptional() @Transform(toBool) @IsBoolean() isSpam?: boolean;
  @IsOptional() @Transform(toBool) @IsBoolean() isFeatured?: boolean;
  @IsOptional() @IsString() @MaxLength(40) category?: string;
}

export class VersionDto {
  @IsInt() @Min(1) version!: number;
}

// ---------------------------------------------------------------- testimonials
export class CreateTestimonialDto {
  @IsString() @Length(1, 120) authorName!: string;
  @IsOptional() @IsString() @MaxLength(120) authorTitle?: string;
  @IsOptional() @IsString() @MaxLength(120) company?: string;
  @IsOptional() @IsString() @MaxLength(120) location?: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsUrl({ require_tld: false }) avatarUrl?: string | null;
  @IsString() @Length(5, 2000) quote!: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() @Min(1) @Max(5) rating?: number | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsUUID() serviceId?: string | null;
  @IsOptional() @IsBoolean() isFeatured?: boolean;
  @IsOptional() @IsBoolean() isPublished?: boolean;
  @IsOptional() @IsInt() sortOrder?: number;
}
export class UpdateTestimonialDto extends PartialType(CreateTestimonialDto) {
  @IsInt() @Min(1) version!: number;
}

// ---------------------------------------------------------------- FAQs
export class CreateFaqCategoryDto {
  @IsString() @Length(1, 80) name!: string;
  @Matches(SLUG) @MaxLength(80) slug!: string;
  @IsOptional() @IsInt() sortOrder?: number;
  @IsOptional() @IsBoolean() isPublished?: boolean;
}
export class UpdateFaqCategoryDto extends PartialType(CreateFaqCategoryDto) {
  @IsInt() @Min(1) version!: number;
}

export class CreateFaqDto {
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsUUID() categoryId?: string | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsUUID() serviceId?: string | null;
  @IsString() @Length(5, 300) question!: string;
  @IsString() @Length(1, 5000) answer!: string;
  @IsOptional() @IsIn(PUBLISH_STATUSES) @ApiPropertyOptional({ enum: PUBLISH_STATUSES }) status?: PublishStatus;
  @IsOptional() @IsInt() sortOrder?: number;
}
export class UpdateFaqDto extends PartialType(CreateFaqDto) {
  @IsInt() @Min(1) version!: number;
}

// ---------------------------------------------------------------- statistics
export class CreateStatisticDto {
  @Matches(/^[a-z0-9_]+$/) @MaxLength(40) key!: string;
  @IsString() @Length(1, 80) label!: string;
  @IsIn(['manual', 'computed']) source!: 'manual' | 'computed';
  @ValidateIf((o: CreateStatisticDto) => o.source === 'manual') @IsNumber() value?: number | null;
  @ValidateIf((o: CreateStatisticDto) => o.source === 'computed')
  @Matches(/^(approved_reviews_count|average_rating|completed_visits|years_since:[0-9]{4})$/)
  metric?: string | null;
  @IsOptional() @IsString() @MaxLength(8) prefix?: string;
  @IsOptional() @IsString() @MaxLength(8) suffix?: string;
  @IsOptional() @IsInt() @Min(0) @Max(2) decimals?: number;
  @IsOptional() @IsInt() sortOrder?: number;
  @IsOptional() @IsBoolean() isVisible?: boolean;
}
export class UpdateStatisticDto extends PartialType(CreateStatisticDto) {
  @IsInt() @Min(1) version!: number;
}

// ---------------------------------------------------------------- categories & areas
export class CreateServiceCategoryDto {
  @IsString() @Length(1, 80) name!: string;
  @Matches(SLUG) @MaxLength(80) slug!: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsInt() sortOrder?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
export class UpdateServiceCategoryDto extends PartialType(CreateServiceCategoryDto) {
  @IsInt() @Min(1) version!: number;
}

export class CreateServiceAreaDto {
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsUUID() parentId?: string | null;
  @IsIn(AREA_KINDS) @ApiProperty({ enum: AREA_KINDS }) kind!: AreaKind;
  @IsString() @Length(1, 120) name!: string;
  @Matches(SLUG) @MaxLength(80) slug!: string;
  /** Outward codes or areas, e.g. NG1, NG10, DE */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @Matches(/^[A-Z]{1,2}([0-9][A-Z0-9]?)?$/, { each: true })
  postcodePrefixes?: string[];
  @IsOptional() @IsString() @MaxLength(5000) intro?: string;
  /** e.g. "15 minutes" */
  @IsOptional() @IsString() @MaxLength(40) driveTime?: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  highlights?: string[];
  @IsOptional() @IsObject() seo?: Record<string, unknown>;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsInt() sortOrder?: number;
}
export class UpdateServiceAreaDto extends PartialType(CreateServiceAreaDto) {
  @IsInt() @Min(1) version!: number;
}

export class CoverageCellDto {
  @IsUUID() serviceId!: string;
  @IsUUID() areaId!: string;
  @IsBoolean() isEnabled!: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(365) leadTimeDays?: number;
  @IsOptional() @IsInt() @Min(0) surchargeMinor?: number;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}
export class UpdateCoverageDto {
  @IsArray() @ArrayMaxSize(2000) @ValidateNested({ each: true }) @Type(() => CoverageCellDto) cells!: CoverageCellDto[];
}

// ---------------------------------------------------------------- redirects
export class CreateRedirectDto {
  /** Old path on this site, e.g. /old-page */
  @Matches(/^\/[^\s?#]*$/, { message: 'Start with / and leave out the domain, e.g. /old-page' })
  @MaxLength(300)
  fromPath!: string;
  /** New path (/services) or full URL */
  @Matches(/^(\/[^\s]*|https?:\/\/[^\s]+)$/, { message: 'Use a path like /services or a full https:// URL' })
  @MaxLength(500)
  toPath!: string;
  @IsOptional() @IsIn([301, 302, 307, 308]) statusCode?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsString() @MaxLength(300) note?: string;
}
export class UpdateRedirectDto extends PartialType(CreateRedirectDto) {
  @IsInt() @Min(1) version!: number;
}

// ---------------------------------------------------------------- projects (Our work)
/** Photos must live in our public-media bucket (uploaded through the media endpoints). */
const STORAGE_IMAGE = /^https?:\/\/[^/]+\/storage\/v1\/object\/public\/public-media\/[^?#\s]+$/;

export class ProjectImageDto {
  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  @Matches(STORAGE_IMAGE, { message: 'Upload the photo through the admin portal' })
  @MaxLength(1000)
  url!: string;
  /** Describes the photo for screen readers and Google Images */
  @IsString() @MaxLength(200) alt!: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() @Min(1) @Max(20000) width?: number | null;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsInt() @Min(1) @Max(20000) height?: number | null;
  /** Point to keep in view when the photo is cropped to a card (0–100, % from the left / top). */
  @IsOptional() @IsNumber() @Min(0) @Max(100) focalX?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) focalY?: number;
}

export class CreateProjectDto {
  @IsString() @Length(2, 120) title!: string;
  @Matches(SLUG) @MaxLength(80) slug!: string;
  /** One or two sentences for the gallery card */
  @IsOptional() @IsString() @MaxLength(300) summary?: string;
  /** The story of the job, plain text (blank lines separate paragraphs) */
  @IsOptional() @IsString() @MaxLength(5000) description?: string;
  /** Grouping for the website filter, e.g. Home, Office, Restaurant */
  @IsOptional() @IsString() @MaxLength(40) category?: string;
  @IsOptional() @IsString() @MaxLength(120) location?: string;
  /** What was fitted, e.g. Daikin Stylish · 2 × 2.5 kW wall splits */
  @IsOptional() @IsString() @MaxLength(160) systemDetails?: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsUUID() serviceId?: string | null;
  /** Service areas whose local page lists this project (e.g. a Claypole job → Newark and Grantham) */
  @IsOptional() @IsArray() @ArrayMaxSize(20) @ArrayUnique() @IsUUID('all', { each: true }) areaIds?: string[];
  @IsOptional() @ValidateIf((_, v) => v !== null) @Matches(/^\d{4}-\d{2}-\d{2}$/) completedOn?: string | null;
  /** Ordered gallery; the first photo is the cover */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ProjectImageDto)
  images?: ProjectImageDto[];
  @IsOptional() @IsBoolean() isFeatured?: boolean;
  @IsOptional() @IsBoolean() isPublished?: boolean;
  @IsOptional() @IsInt() sortOrder?: number;
}
export class UpdateProjectDto extends PartialType(CreateProjectDto) {
  @IsInt() @Min(1) version!: number;
}

// ---------------------------------------------------------------- reviews
export class CreateReviewDto {
  @IsString() @Length(1, 120) authorName!: string;
  @IsOptional() @IsEmail() authorEmail?: string;
  @IsOptional() @IsString() @MaxLength(120) authorLocation?: string;
  @IsInt() @Min(1) @Max(5) rating!: number;
  @IsOptional() @IsString() @MaxLength(160) title?: string;
  @IsString() @Length(1, 5000) body!: string;
  @IsOptional() @ValidateIf((_, v) => v !== null) @IsUUID() serviceId?: string | null;
  @IsOptional() @IsIn(['website', 'google', 'facebook', 'checkatrade', 'trustpilot', 'other']) source?: string;
  @IsOptional() @IsUrl() externalUrl?: string;
}
export class UpdateReviewDto extends PartialType(CreateReviewDto) {
  @IsInt() @Min(1) version!: number;
}

export class ModerateReviewDto {
  @IsInt() @Min(1) version!: number;
  @IsIn(REVIEW_STATUSES) @ApiProperty({ enum: REVIEW_STATUSES }) status!: ReviewStatus;
  @IsOptional() @IsBoolean() isSpam?: boolean;
  @ValidateIf((o: ModerateReviewDto) => o.status === 'rejected') @IsString() @Length(1, 500) rejectionReason?: string;
}

export class PublicReviewDto extends CreateReviewDto {
  @IsOptional() @IsString() website?: string;
  @IsOptional() @IsInt() startedAt?: number;
  @IsOptional() @IsString() @MaxLength(4096) captchaToken?: string;
}

export class PublicLeadDto {
  @IsString() @Length(1, 160) fullName!: string;
  @ValidateIf((o: PublicLeadDto) => !o.phone) @IsEmail() email?: string;
  @ValidateIf((o: PublicLeadDto) => !o.email) @IsString() @Length(7, 30) phone?: string;
  @IsOptional() @IsString() @MaxLength(10) postcode?: string;
  @IsOptional() @IsString() @MaxLength(5000) message?: string;
  @IsIn(['contact_form', 'callback']) kind!: 'contact_form' | 'callback';
  /** What the enquiry is about, e.g. "Servicing / maintenance" (shown on the lead; linked to a service when it names one) */
  @IsOptional() @IsString() @MaxLength(80) service?: string;
  @IsOptional() @IsBoolean() consentMarketing?: boolean;
  @IsOptional() @IsObject() attribution?: Record<string, string>;
  @IsOptional() @IsString() website?: string;
  @IsOptional() @IsInt() startedAt?: number;
  @IsOptional() @IsString() @MaxLength(4096) captchaToken?: string;
}
