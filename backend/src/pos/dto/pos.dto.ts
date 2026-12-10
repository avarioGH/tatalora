import {
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ArrayMinSize,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export const ALLOWED_POS_PAYMENT_METHODS = [
  'CASH',
  'DEBIT',
  'CREDIT',
  'QRIS',
  'EWALLET',
  'BANK_TRANSFER',
] as const;

export type PosPaymentMethod = (typeof ALLOWED_POS_PAYMENT_METHODS)[number];

export class PosCheckoutItemDto {
  @IsUUID()
  productId: string;

  @IsNumber()
  @Min(0.0001)
  qty: number;

  // Non-authoritative client comparison price
  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;
}

export class PosCheckoutDto {
  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @IsString()
  @IsIn(ALLOWED_POS_PAYMENT_METHODS)
  paymentMethod: PosPaymentMethod;

  @IsString()
  @IsNotEmpty()
  idempotency_key: string;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  paidAmount?: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PosCheckoutItemDto)
  items: PosCheckoutItemDto[];

  // Non-authoritative client comparison totals (used for stale-cart detection)
  @IsOptional()
  @IsNumber()
  @Min(0)
  subtotal?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  tax?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  serviceFee?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  total?: number;

  @IsOptional()
  @IsString()
  newCustomerName?: string;

  @IsOptional()
  @IsString()
  newCustomerPhone?: string;

  @IsOptional()
  @IsString()
  newCustomerAddress?: string;
}

export class OpenShiftDto {
  @IsUUID()
  outletId: string;

  @IsUUID()
  terminalId: string;

  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @IsNumber()
  @Min(0)
  startingCash: number;
}

export class CloseShiftDto {
  @IsOptional()
  @IsUUID()
  sessionId?: string;

  @IsNumber()
  @Min(0)
  endingCash: number;

  @IsOptional()
  @IsString()
  closureReason?: string;

  @IsOptional()
  @IsString()
  closingNotes?: string;
}

export class PosHistoryQueryDto {
  @IsOptional()
  @IsUUID()
  warehouseId?: string;
}
