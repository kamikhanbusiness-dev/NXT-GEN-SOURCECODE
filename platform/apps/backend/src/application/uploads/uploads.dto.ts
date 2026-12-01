import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';

export const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/avif'] as const;

export class RequestUploadDto {
  /** PublishedForm.versionId the visitor is filling in */
  @IsUUID() versionId!: string;
  /** Key of a `file` field in that version */
  @Matches(/^[a-z][a-z0-9_]{0,62}$/) fieldKey!: string;
  @IsString() @Length(1, 200) fileName!: string;
  @IsString() @Length(3, 100) mime!: string;
  /** Bytes */
  @IsInt() @Min(1) @Max(50 * 1024 * 1024) size!: number;
}

export class RequestMediaUploadDto {
  @IsString() @Length(1, 200) fileName!: string;
  @IsIn(MEDIA_TYPES) @ApiProperty({ enum: MEDIA_TYPES }) mime!: string;
  @IsInt() @Min(1) @Max(5 * 1024 * 1024) size!: number;
}

export class UploadTicketResponse {
  /** Put this object in the form answer once the PUT succeeds */
  path!: string;
  /** PUT the file bytes here (Content-Type = mime). Valid for about 2 hours */
  uploadUrl!: string;
  token!: string;
}

export class MediaTicketResponse extends UploadTicketResponse {
  /** Permanent public URL once uploaded */
  publicUrl!: string;
}

export class SignedUrlResponse {
  url!: string;
  expiresInSeconds!: number;
}
