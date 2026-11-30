import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsInt, IsOptional, Min } from 'class-validator';
import { POST_STATUSES, type PostStatus } from '@nxtgen/shared-types';
import { PageQueryDto } from '../../shared/pagination/pagination';

export class ListPostsQueryDto extends PageQueryDto {
  @IsOptional() @IsIn(POST_STATUSES) @ApiPropertyOptional({ enum: POST_STATUSES }) status?: PostStatus;
}

export class PublishPostDto {
  @IsInt() @Min(1) version!: number;
  /** Leave empty to publish now; a future date schedules the post */
  @IsOptional() @IsDateString() publishAt?: string;
}

export class PostVersionDto {
  @IsInt() @Min(1) version!: number;
}

export class PostResponse {
  id!: string;
  slug!: string;
  title!: string;
  excerpt!: string;
  /** Sanitised HTML */
  body!: string;
  coverUrl!: string | null;
  coverAlt!: string;
  category!: string;
  tags!: string[];
  authorName!: string;
  @ApiProperty({ enum: POST_STATUSES }) status!: PostStatus;
  publishedAt!: Date | null;
  @ApiProperty({ type: 'object', additionalProperties: true }) seo!: Record<string, unknown>;
  readingMinutes!: number;
  updatedAt!: Date;
  version!: number;
}

export class PostPageResponse {
  @ApiProperty({ type: [PostResponse] }) items!: PostResponse[];
  page!: number;
  pageSize!: number;
  total!: number;
  totalPages!: number;
}
