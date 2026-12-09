import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class CreatePicAssignmentDto {
  @IsUUID()
  outlet_id: string;

  @IsOptional()
  @IsUUID()
  terminal_id?: string;

  @IsUUID()
  user_id: string;

  @IsIn(['OUTLET', 'SHIFT', 'TERMINAL', 'APPROVAL'])
  assignment_scope: string;

  @IsIn(['PRIMARY', 'BACKUP', 'ACTING', 'TEMPORARY'])
  assignment_type: string;

  @IsDateString()
  effective_start: string;

  @IsOptional()
  @IsDateString()
  effective_end?: string;

  @IsOptional()
  responsibilities?: string[];

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateShiftTemplateDto {
  @IsOptional()
  @IsUUID()
  outlet_id?: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  start_time: string;

  @IsString()
  @IsNotEmpty()
  end_time: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  break_minutes?: number;

  @IsOptional()
  @IsBoolean()
  is_overnight?: boolean;

  @IsOptional()
  @IsString()
  color?: string;
}

export class UpdateShiftTemplateDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  start_time?: string;

  @IsOptional()
  @IsString()
  end_time?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  break_minutes?: number;

  @IsOptional()
  @IsBoolean()
  is_overnight?: boolean;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsBoolean()
  status?: boolean;
}

export class UpdateWorkScheduleDto {
  @IsOptional()
  @IsDateString()
  start_at?: string;

  @IsOptional()
  @IsDateString()
  end_at?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class AttendanceCorrectionDto {
  @IsUUID()
  attendance_id: string;

  @IsString()
  @IsNotEmpty()
  reason: string;

  @IsOptional()
  @IsDateString()
  requested_clock_in?: string;

  @IsOptional()
  @IsDateString()
  requested_clock_out?: string;
}

export class CreateAvailabilityDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  day_of_week?: number;

  @IsOptional()
  @IsDateString()
  specific_date?: string;

  @IsString()
  @IsNotEmpty()
  start_time: string;

  @IsString()
  @IsNotEmpty()
  end_time: string;

  @IsIn(['PREFERRED', 'UNAVAILABLE', 'REST_DAY'])
  availability_type: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateLeaveRequestDto {
  @IsOptional()
  @IsUUID()
  outlet_id?: string;

  @IsIn(['ANNUAL', 'SICK', 'PERSONAL', 'UNPAID', 'OTHER'])
  leave_type: string;

  @IsDateString()
  start_at: string;

  @IsDateString()
  end_at: string;

  @IsOptional()
  @IsBoolean()
  is_full_day?: boolean;

  @IsString()
  @IsNotEmpty()
  reason: string;
}

export class CreateShiftSwapDto {
  @IsUUID()
  outlet_id: string;

  @IsUUID()
  replacement_id: string;

  @IsUUID()
  source_schedule_id: string;

  @IsOptional()
  @IsUUID()
  target_schedule_id?: string;

  @IsIn(['EXCHANGE', 'COVER'])
  swap_type: 'EXCHANGE' | 'COVER';

  @IsString()
  @IsNotEmpty()
  reason: string;
}

export class RespondShiftSwapDto {
  @IsIn(['ACCEPT', 'REJECT'])
  decision: 'ACCEPT' | 'REJECT';
}

export class CreateWorkScheduleDto {
  @IsUUID()
  outlet_id: string;

  @IsUUID()
  user_id: string;

  @IsOptional()
  @IsUUID()
  template_id?: string;

  @IsDateString()
  shift_date: string;

  @IsDateString()
  start_at: string;

  @IsDateString()
  end_at: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ClockInDto {
  @IsUUID()
  outlet_id: string;

  @IsOptional()
  @IsUUID()
  schedule_id?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateHandoverDto {
  @IsUUID()
  outlet_id: string;

  @IsIn(['PIC', 'CASHIER'])
  handover_type: string;

  @IsUUID()
  to_user_id: string;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class DecideApprovalDto {
  @IsIn(['APPROVED', 'REJECTED'])
  status: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  decision_notes?: string;
}
