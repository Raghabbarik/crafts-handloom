import { ProductStatus } from '@prisma/client';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateProductDto {
  @IsString()
  name: string;

  @IsString()
  category: string;

  @IsString()
  district: string;

  @IsInt()
  @Min(50)
  priceInr: number;

  @IsInt()
  @Min(0)
  stock: number;

  @IsOptional()
  @IsInt()
  @Min(50)
  weightGrams?: number;

  @IsOptional()
  @IsString()
  dimensions?: string;

  @IsString()
  description: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  images: string[];

  // Making Story fields
  @IsString()
  makerName: string;

  @IsOptional()
  @IsString()
  makerPhotoUrl?: string;

  @IsString()
  village: string;

  @IsString()
  processSummary: string;

  @IsInt()
  @Min(1)
  daysTaken: number;

  @IsString()
  material: string;

  @IsString()
  meaning: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  processPhotos?: string[];

  @IsOptional()
  @IsString()
  videoUrl?: string;

  @IsBoolean()
  makerConsent: boolean;
}

export class UpdateStockDto {
  @IsInt()
  @Min(0)
  stock: number;
}

export class ApproveProductDto {
  @IsEnum(ProductStatus)
  status: ProductStatus;

  @IsOptional()
  @IsString()
  checkedBy?: string;

  @IsOptional()
  @IsString()
  rejectionNote?: string;
}

export class CreateReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsString()
  comment: string;
}
