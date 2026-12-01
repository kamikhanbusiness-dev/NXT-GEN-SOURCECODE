import { Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';
import { ADMIN_ROLES, type AdminRole } from '@nxtgen/shared-types';

export class UpdateAdminUserDto {
  @IsInt() @Min(1) version!: number;
  @IsOptional() @IsIn(ADMIN_ROLES) role?: AdminRole;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsString() @Length(1, 120) fullName?: string;
}

export class InviteAdminDto {
  @IsEmail() email!: string;
  @IsString() @Length(1, 120) fullName!: string;
  @IsIn(ADMIN_ROLES) role!: AdminRole;
}

export class AuditQueryDto {
  @IsOptional() @IsString() @MaxLength(60) table?: string;
  @IsOptional() @IsString() @MaxLength(80) recordId?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit: number = 50;
}
