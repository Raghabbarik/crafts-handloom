import { UserRole } from '@prisma/client';
import { IsEmail, IsEnum, IsIn, IsOptional, IsString, MinLength } from 'class-validator';

export class RequestOtpDto {
  @IsString()
  @MinLength(3)
  identifier: string; // mobile number or email

  @IsIn(['sms', 'email'])
  channel: 'sms' | 'email';

  @IsOptional()
  @IsEnum(UserRole)
  roleHint?: UserRole;
}

export class VerifyOtpDto {
  @IsString()
  identifier: string;

  @IsString()
  otpCode: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @IsOptional()
  @IsString()
  adminPasscode?: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  mobile?: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsString()
  addressLine?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  pincode?: string;
}
