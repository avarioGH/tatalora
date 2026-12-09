import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { ALLOWED_POS_PAYMENT_METHODS } from './pos.dto';
import type { PosPaymentMethod } from './pos.dto';

export class CreateOutletDto {
  @IsString()
  @IsNotEmpty()
  code: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsUUID()
  warehouse_id: string;

  @IsOptional()
  @IsUUID()
  pic_user_id?: string;
}

export class UpdateOutletDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsUUID()
  warehouse_id?: string;

  @IsOptional()
  @IsUUID()
  pic_user_id?: string;

  @IsOptional()
  @IsBoolean()
  status?: boolean;
}

export class CreateTerminalDto {
  @IsUUID()
  outlet_id: string;

  @IsString()
  @IsNotEmpty()
  code: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsIn(['STANDARD', 'MOBILE', 'KIOSK'])
  terminal_type?: string;

  @IsOptional()
  @IsUUID()
  warehouse_id?: string;

  @IsOptional()
  @IsIn(['SINGLE_ACTIVE', 'SHARED'])
  session_policy?: string;
}

export class UpdateTerminalDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsIn(['STANDARD', 'MOBILE', 'KIOSK'])
  terminal_type?: string;

  @IsOptional()
  @IsUUID()
  warehouse_id?: string;

  @IsOptional()
  @IsIn(['SINGLE_ACTIVE', 'SHARED'])
  session_policy?: string;

  @IsOptional()
  @IsBoolean()
  status?: boolean;
}

export class AssignOutletEmployeeDto {
  @IsUUID()
  user_id: string;

  @IsIn(['MANAGER', 'SUPERVISOR', 'CASHIER', 'SALESPERSON'])
  role_name: string;

  @IsOptional()
  @IsBoolean()
  is_pic?: boolean;

  @IsOptional()
  @IsBoolean()
  status?: boolean;
}

export class UpsertPaymentMappingDto {
  @IsOptional()
  @IsUUID()
  outlet_id?: string;

  @IsString()
  @IsIn(ALLOWED_POS_PAYMENT_METHODS)
  payment_method: PosPaymentMethod;

  @IsUUID()
  cash_account_id: string;

  @IsOptional()
  @IsString()
  display_name?: string;

  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}

export class UpsertPosSettingDto {
  @IsOptional()
  @IsUUID()
  outlet_id?: string;

  @IsOptional()
  @IsUUID()
  terminal_id?: string;

  @IsString()
  @IsNotEmpty()
  key: string;

  value: unknown;
}
