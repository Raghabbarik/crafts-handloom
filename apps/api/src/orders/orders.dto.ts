import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class OrderItemInput {
  @IsString()
  productId: string;

  @IsInt()
  @Min(1)
  quantity: number;
}

export class CreateOrderDto {
  @IsString()
  recipientName: string;

  @IsString()
  recipientMobile: string;

  @IsString()
  addressLine: string;

  @IsString()
  city: string;

  @IsString()
  state: string;

  @IsString()
  pincode: string;

  @IsIn(['TEST_UPI', 'TEST_CARD'])
  paymentMethod: 'TEST_UPI' | 'TEST_CARD';

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderItemInput)
  items: OrderItemInput[];
}

export class SellerOrderActionDto {
  @IsIn(['ACCEPT', 'PACK', 'CANCEL'])
  action: 'ACCEPT' | 'PACK' | 'CANCEL';

  @IsOptional()
  @IsString()
  packingPhoto?: string;
}
