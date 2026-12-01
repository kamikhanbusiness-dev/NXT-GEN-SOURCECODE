import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Length, Matches, MaxLength, Min } from 'class-validator';

export class CreatePageDto {
  @IsString() @Length(1, 120) title!: string;
  /** URL of the new page: lowercase words separated by hyphens (becomes /<slug>) */
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, { message: 'Use lowercase words separated by hyphens, e.g. heat-pump-grants' })
  @MaxLength(80)
  slug!: string;
}

export class PublishPageDto {
  @IsInt() @Min(1) version!: number;
  /** Shown in the revision history, e.g. "Updated summer offer" */
  @IsOptional() @IsString() @MaxLength(200) note?: string;
}

export class PageVersionDto {
  @IsInt() @Min(1) version!: number;
}

export class RenamePageDto {
  @IsInt() @Min(1) version!: number;
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, { message: 'Use lowercase words separated by hyphens' })
  @MaxLength(80)
  slug!: string;
}

export class PageSummaryResponse {
  id!: string;
  slug!: string;
  /** Website URL */
  path!: string;
  @ApiProperty({ enum: ['system', 'custom'] }) kind!: 'system' | 'custom';
  title!: string;
  @ApiProperty({ enum: ['draft', 'published', 'changed'] }) status!: 'draft' | 'published' | 'changed';
  blockCount!: number;
  publishedAt!: Date | null;
  updatedAt!: Date;
  version!: number;
}

export class PageDetailResponse extends PageSummaryResponse {
  /** PageDocument (see pageDocumentSchema in @nxtgen/shared-types) */
  @ApiProperty({ type: 'object', additionalProperties: true }) draft!: Record<string, unknown>;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true }) published!: Record<
    string,
    unknown
  > | null;
}

export class PageRevisionResponse {
  revisionNo!: number;
  note!: string;
  createdAt!: Date;
  authorName!: string | null;
}

export class PreviewLinkResponse {
  /** Open this URL to see the draft on the real website (valid for 1 hour) */
  url!: string;
  expiresAt!: string;
}
