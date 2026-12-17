import { SellerStatus } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';

export class RegisterSellerDto {
  @IsString()
  shopName: string;

  @IsString()
  makerName: string;

  @IsOptional()
  @IsString()
  bio?: string;

  @IsOptional()
  @IsString()
  photoUrl?: string;

  @IsString()
  village: string;

  @IsString()
  district: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsString()
  pincode: string;

  @IsString()
  gstinOrEnrolment: string;

  @IsOptional()
  @IsBoolean()
  hasGstRegistration?: boolean;

  @IsString()
  bankAccountName: string;

  @IsString()
  bankAccountNumber: string;

  @IsString()
  bankIfsc: string;

  @IsOptional()
  @IsString()
  upiId?: string;
}

export class UpdateSellerProfileDto {
  @IsOptional()
  @IsString()
  shopName?: string;

  @IsOptional()
  @IsString()
  makerName?: string;

  @IsOptional()
  @IsString()
  bio?: string;

  @IsOptional()
  @IsString()
  photoUrl?: string;

  @IsOptional()
  @IsString()
  village?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsString()
  pincode?: string;
}

export class VerifySellerDto {
  @IsEnum(SellerStatus)
  status: SellerStatus;

  @IsOptional()
  @IsString()
  rejectionReason?: string;
}
