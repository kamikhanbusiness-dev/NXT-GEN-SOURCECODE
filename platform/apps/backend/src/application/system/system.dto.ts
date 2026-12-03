import { Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';
import { ASSIGNABLE_ROLES, type AssignableRole } from '@nxtgen/shared-types';

export class UpdateAdminUserDto {
  @IsInt() @Min(1) version!: number;
  @IsOptional()
  @IsIn(ASSIGNABLE_ROLES, { message: 'Role must be worker or super_admin (Owner)' })
  role?: AssignableRole;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsString() @Length(1, 120) fullName?: string;
}

export class InviteAdminDto {
  @IsEmail() email!: string;
  @IsString() @Length(1, 120) fullName!: string;
  @IsIn(ASSIGNABLE_ROLES, { message: 'Role must be worker or super_admin (Owner)' }) role!: AssignableRole;
}

export class AuditQueryDto {
  @IsOptional() @IsString() @MaxLength(60) table?: string;
  @IsOptional() @IsString() @MaxLength(80) recordId?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit: number = 50;
}
