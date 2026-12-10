-- Non-destructive POS Phase 0-6 schema migration (compatible with existing TEXT primary keys in PostgreSQL/Supabase)

CREATE TABLE IF NOT EXISTS "PosOutlet" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Jakarta',
    "operating_hours" JSONB,
    "warehouse_id" TEXT NOT NULL,
    "pic_user_id" TEXT,
    "status" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "PosOutlet_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosOutlet_company_id_idx" ON "PosOutlet"("company_id");
CREATE UNIQUE INDEX IF NOT EXISTS "PosOutlet_company_id_code_key" ON "PosOutlet"("company_id", "code");

CREATE TABLE IF NOT EXISTS "PosTerminal" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "outlet_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "terminal_type" TEXT NOT NULL DEFAULT 'STANDARD',
    "warehouse_id" TEXT,
    "session_policy" TEXT NOT NULL DEFAULT 'SINGLE_ACTIVE',
    "status" BOOLEAN NOT NULL DEFAULT true,
    "last_activity_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "PosTerminal_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosTerminal_company_id_outlet_id_idx" ON "PosTerminal"("company_id", "outlet_id");
CREATE UNIQUE INDEX IF NOT EXISTS "PosTerminal_company_id_outlet_id_code_key" ON "PosTerminal"("company_id", "outlet_id", "code");

CREATE TABLE IF NOT EXISTS "PosOutletEmployee" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "outlet_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role_name" TEXT NOT NULL DEFAULT 'CASHIER',
    "is_pic" BOOLEAN NOT NULL DEFAULT false,
    "status" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosOutletEmployee_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosOutletEmployee_company_id_user_id_idx" ON "PosOutletEmployee"("company_id", "user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "PosOutletEmployee_outlet_id_user_id_key" ON "PosOutletEmployee"("outlet_id", "user_id");

CREATE TABLE IF NOT EXISTS "PosPaymentMapping" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "outlet_id" TEXT,
    "payment_method" TEXT NOT NULL,
    "cash_account_id" TEXT NOT NULL,
    "display_name" TEXT,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosPaymentMapping_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosPaymentMapping_company_id_idx" ON "PosPaymentMapping"("company_id");
CREATE UNIQUE INDEX IF NOT EXISTS "PosPaymentMapping_company_id_outlet_id_payment_method_key" ON "PosPaymentMapping"("company_id", "outlet_id", "payment_method");

CREATE TABLE IF NOT EXISTS "PosSetting" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "outlet_id" TEXT,
    "terminal_id" TEXT,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosSetting_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosSetting_company_id_idx" ON "PosSetting"("company_id");
CREATE UNIQUE INDEX IF NOT EXISTS "PosSetting_company_id_outlet_id_terminal_id_key_key" ON "PosSetting"("company_id", "outlet_id", "terminal_id", "key");

CREATE TABLE IF NOT EXISTS "PosPicAssignment" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "outlet_id" TEXT NOT NULL,
    "terminal_id" TEXT,
    "user_id" TEXT NOT NULL,
    "assignment_scope" TEXT NOT NULL DEFAULT 'OUTLET',
    "assignment_type" TEXT NOT NULL DEFAULT 'PRIMARY',
    "effective_start" TIMESTAMP(3) NOT NULL,
    "effective_end" TIMESTAMP(3),
    "responsibilities" JSONB,
    "assigned_by" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosPicAssignment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosPicAssignment_company_id_outlet_id_status_idx" ON "PosPicAssignment"("company_id", "outlet_id", "status");

CREATE TABLE IF NOT EXISTS "PosWorkShiftTemplate" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "outlet_id" TEXT,
    "name" TEXT NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "break_minutes" INTEGER NOT NULL DEFAULT 0,
    "is_overnight" BOOLEAN NOT NULL DEFAULT false,
    "color" TEXT NOT NULL DEFAULT '#4f46e5',
    "status" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosWorkShiftTemplate_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosWorkShiftTemplate_company_id_idx" ON "PosWorkShiftTemplate"("company_id");

CREATE TABLE IF NOT EXISTS "PosWorkSchedule" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "outlet_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "template_id" TEXT,
    "shift_date" TIMESTAMP(3) NOT NULL,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT,
    "published_by" TEXT,
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosWorkSchedule_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosWorkSchedule_company_id_outlet_id_shift_date_idx" ON "PosWorkSchedule"("company_id", "outlet_id", "shift_date");
CREATE INDEX IF NOT EXISTS "PosWorkSchedule_company_id_user_id_start_at_end_at_idx" ON "PosWorkSchedule"("company_id", "user_id", "start_at", "end_at");

CREATE TABLE IF NOT EXISTS "PosAttendanceSession" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "outlet_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "schedule_id" TEXT,
    "clock_in_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clock_out_at" TIMESTAMP(3),
    "break_start_at" TIMESTAMP(3),
    "break_end_at" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'CLOCKED_IN',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosAttendanceSession_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosAttendanceSession_company_id_user_id_status_idx" ON "PosAttendanceSession"("company_id", "user_id", "status");

CREATE TABLE IF NOT EXISTS "PosHandover" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "outlet_id" TEXT NOT NULL,
    "terminal_id" TEXT,
    "handover_type" TEXT NOT NULL,
    "from_user_id" TEXT NOT NULL,
    "to_user_id" TEXT NOT NULL,
    "outgoing_shift_id" TEXT,
    "incoming_shift_id" TEXT,
    "reason" TEXT,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "approved_by" TEXT,
    "expires_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosHandover_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosHandover_company_id_outlet_id_status_idx" ON "PosHandover"("company_id", "outlet_id", "status");

CREATE TABLE IF NOT EXISTS "PosApprovalRequest" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "outlet_id" TEXT,
    "request_type" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "requester_id" TEXT NOT NULL,
    "approver_id" TEXT,
    "reason" TEXT NOT NULL,
    "payload" JSONB,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "decision_notes" TEXT,
    "decided_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosApprovalRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosApprovalRequest_company_id_status_idx" ON "PosApprovalRequest"("company_id", "status");

CREATE TABLE IF NOT EXISTS "PosEmployeeAvailability" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "day_of_week" INTEGER,
    "specific_date" TIMESTAMP(3),
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "availability_type" TEXT NOT NULL,
    "effective_start" TIMESTAMP(3),
    "effective_end" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosEmployeeAvailability_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosEmployeeAvailability_company_id_user_id_idx" ON "PosEmployeeAvailability"("company_id", "user_id");

CREATE TABLE IF NOT EXISTS "PosLeaveRequest" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "outlet_id" TEXT,
    "user_id" TEXT NOT NULL,
    "leave_type" TEXT NOT NULL,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3) NOT NULL,
    "is_full_day" BOOLEAN NOT NULL DEFAULT true,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "approval_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosLeaveRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosLeaveRequest_company_id_user_id_status_idx" ON "PosLeaveRequest"("company_id", "user_id", "status");

CREATE TABLE IF NOT EXISTS "PosShiftSwapRequest" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "outlet_id" TEXT NOT NULL,
    "requester_id" TEXT NOT NULL,
    "replacement_id" TEXT NOT NULL,
    "source_schedule_id" TEXT NOT NULL,
    "target_schedule_id" TEXT,
    "swap_type" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING_ACCEPTANCE',
    "approval_id" TEXT,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosShiftSwapRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosShiftSwapRequest_company_id_outlet_id_status_idx" ON "PosShiftSwapRequest"("company_id", "outlet_id", "status");
CREATE INDEX IF NOT EXISTS "PosShiftSwapRequest_company_id_requester_id_idx" ON "PosShiftSwapRequest"("company_id", "requester_id");
CREATE INDEX IF NOT EXISTS "PosShiftSwapRequest_company_id_replacement_id_idx" ON "PosShiftSwapRequest"("company_id", "replacement_id");

CREATE TABLE IF NOT EXISTS "PosCashMovement" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "shift_id" TEXT NOT NULL,
    "outlet_id" TEXT,
    "user_id" TEXT NOT NULL,
    "movement_type" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosCashMovement_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosCashMovement_company_id_shift_id_idx" ON "PosCashMovement"("company_id", "shift_id");

CREATE TABLE IF NOT EXISTS "PosLoyaltyTransaction" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "sales_order_id" TEXT,
    "points_delta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosLoyaltyTransaction_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosLoyaltyTransaction_company_id_customer_id_idx" ON "PosLoyaltyTransaction"("company_id", "customer_id");

CREATE TABLE IF NOT EXISTS "PosPromotion" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "outlet_id" TEXT,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "discount_type" TEXT NOT NULL,
    "discount_value" DECIMAL(15,2) NOT NULL,
    "min_purchase" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PosPromotion_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PosPromotion_company_id_is_active_idx" ON "PosPromotion"("company_id", "is_active");
CREATE UNIQUE INDEX IF NOT EXISTS "PosPromotion_company_id_code_key" ON "PosPromotion"("company_id", "code");

-- Extend PosShift safely
ALTER TABLE "PosShift" ADD COLUMN IF NOT EXISTS "outlet_id" TEXT;
ALTER TABLE "PosShift" ADD COLUMN IF NOT EXISTS "terminal_id" TEXT;
ALTER TABLE "PosShift" ADD COLUMN IF NOT EXISTS "schedule_id" TEXT;
ALTER TABLE "PosShift" ADD COLUMN IF NOT EXISTS "attendance_id" TEXT;
ALTER TABLE "PosShift" ADD COLUMN IF NOT EXISTS "pic_assignment_id" TEXT;
ALTER TABLE "PosShift" ADD COLUMN IF NOT EXISTS "closed_by" TEXT;
ALTER TABLE "PosShift" ADD COLUMN IF NOT EXISTS "closure_reason" TEXT;
ALTER TABLE "PosShift" ADD COLUMN IF NOT EXISTS "closing_notes" TEXT;
ALTER TABLE "PosShift" ADD COLUMN IF NOT EXISTS "handover_id" TEXT;

ALTER TABLE "PosShift"
    ALTER COLUMN "starting_cash" TYPE DECIMAL(15,2) USING "starting_cash"::DECIMAL(15,2),
    ALTER COLUMN "ending_cash" TYPE DECIMAL(15,2) USING "ending_cash"::DECIMAL(15,2);

-- Foreign keys between POS tables (using matching TEXT IDs)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PosTerminal_outlet_id_fkey') THEN
        ALTER TABLE "PosTerminal" ADD CONSTRAINT "PosTerminal_outlet_id_fkey"
            FOREIGN KEY ("outlet_id") REFERENCES "PosOutlet"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PosOutletEmployee_outlet_id_fkey') THEN
        ALTER TABLE "PosOutletEmployee" ADD CONSTRAINT "PosOutletEmployee_outlet_id_fkey"
            FOREIGN KEY ("outlet_id") REFERENCES "PosOutlet"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PosPaymentMapping_outlet_id_fkey') THEN
        ALTER TABLE "PosPaymentMapping" ADD CONSTRAINT "PosPaymentMapping_outlet_id_fkey"
            FOREIGN KEY ("outlet_id") REFERENCES "PosOutlet"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PosSetting_outlet_id_fkey') THEN
        ALTER TABLE "PosSetting" ADD CONSTRAINT "PosSetting_outlet_id_fkey"
            FOREIGN KEY ("outlet_id") REFERENCES "PosOutlet"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PosSetting_terminal_id_fkey') THEN
        ALTER TABLE "PosSetting" ADD CONSTRAINT "PosSetting_terminal_id_fkey"
            FOREIGN KEY ("terminal_id") REFERENCES "PosTerminal"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PosShift_outlet_id_fkey') THEN
        ALTER TABLE "PosShift" ADD CONSTRAINT "PosShift_outlet_id_fkey"
            FOREIGN KEY ("outlet_id") REFERENCES "PosOutlet"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PosShift_terminal_id_fkey') THEN
        ALTER TABLE "PosShift" ADD CONSTRAINT "PosShift_terminal_id_fkey"
            FOREIGN KEY ("terminal_id") REFERENCES "PosTerminal"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    END IF;
END $$;
