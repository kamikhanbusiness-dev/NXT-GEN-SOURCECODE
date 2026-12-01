import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min } from 'class-validator';
import { MEDIA_TYPES } from '../uploads/uploads.dto';
import { PageQueryDto } from '../../shared/pagination/pagination';

export class RegisterMediaDto {
  /** `path` returned by POST /admin/v1/media/uploads, after the file was PUT to the upload URL */
  @Matches(/^media\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,120}$/, { message: 'Invalid upload path' }) path!: string;
  @IsString() @Length(1, 200) fileName!: string;
  @IsIn(MEDIA_TYPES) @ApiProperty({ enum: MEDIA_TYPES }) mime!: string;
  @IsInt() @Min(1) @Max(5 * 1024 * 1024) sizeBytes!: number;
  @IsOptional() @IsInt() @Min(1) @Max(20000) width?: number;
  @IsOptional() @IsInt() @Min(1) @Max(20000) height?: number;
  /** Describe the image for screen readers and Google Images */
  @IsString() @MaxLength(160) alt!: string;
}

export class UpdateMediaDto {
  @IsInt() @Min(1) version!: number;
  @IsString() @MaxLength(160) alt!: string;
}

export class ListMediaQueryDto extends PageQueryDto {}

export class MediaResponse {
  id!: string;
  path!: string;
  url!: string;
  fileName!: string;
  mime!: string;
  sizeBytes!: number;
  width!: number | null;
  height!: number | null;
  alt!: string;
  createdAt!: Date;
  version!: number;
}

export class MediaPageResponse {
  @ApiProperty({ type: [MediaResponse] }) items!: MediaResponse[];
  page!: number;
  pageSize!: number;
  total!: number;
  totalPages!: number;
}
