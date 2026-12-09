# Tatalora POS — Phase 0 Implementation Report

## Summary of Changes

1. **Strict Request Validation (`backend/src/pos/dto/pos.dto.ts`, `pos.controller.ts`)**:
   - Replaced `data: any` with `PosCheckoutDto`, `PosCheckoutItemDto`, `OpenShiftDto`, `CloseShiftDto`, and `PosHistoryQueryDto` using `class-validator` and `class-transformer`.
   - `companyId` and `userId` are derived exclusively from JWT `req.user`.

2. **Server-Authoritative Pricing (`backend/src/pos/pos.service.ts`)**:
   - `processCheckout` fetches `Product` records scoped by `company_id`, validates `status: true`, and recomputes `subtotal` and `total_amount` using `Prisma.Decimal`.
   - Returns structured `PRICE_MISMATCH` error if client-supplied `total` differs by `> 0.01`.
   - Rejects underpayment and computes `change_due` for `CASH`.

3. **Monetary Precision (`backend/prisma/schema.prisma`)**:
   - Migrated `PosShift.starting_cash` (`Float` → `Decimal @db.Decimal(15, 2)`) and `PosShift.ending_cash` (`Float?` → `Decimal? @db.Decimal(15, 2)`).
   - Non-destructive PostgreSQL migration SQL:
     ```sql
     ALTER TABLE "PosShift"
       ALTER COLUMN "starting_cash" TYPE DECIMAL(15,2) USING "starting_cash"::DECIMAL(15,2),
       ALTER COLUMN "ending_cash" TYPE DECIMAL(15,2) USING "ending_cash"::DECIMAL(15,2);
     ```

4. **Explicit CashAccount Mapping (`backend/src/pos/pos.service.ts`)**:
   - Replaced `cashAccount.findFirst()` with `PAYMENT_METHOD_ACCOUNT_TYPES` mapping (`CASH` → `Cash`/`Petty Cash`, `QRIS`/`EWALLET` → `Digital Wallet`/`Bank`, `DEBIT`/`CREDIT`/`BANK_TRANSFER` → `Bank`).
   - Throws `PAYMENT_ACCOUNT_NOT_CONFIGURED` if no active `CashAccount` matches.

5. **Inventory Integrity & Collision-Safe Numbering**:
   - Removed hardcoded `allowNegative: true` in `InventoryService.issueStock` (now `allowNegative: false`).
   - Replaced `'PAY-' + Date.now()` and `'TRX-' + Date.now()` with `SequenceService.generateNumber(tx, companyId, 'PAY'/'TRX', ...)`.

6. **Frontend Compatibility (`frontend/src/app/pos/new-transaction/page.tsx`)**:
   - Updated receipt state to use server-returned `total_amount`, `tendered_amount`, and `change_due`.

## Remaining Risks & Deferred Items
- **Accounting Event Outbox**: `EventEmitter2.emitAsync` runs inside `prisma.$transaction`; if an async listener fails after commit or external side effects occur, no durable outbox table exists yet (deferred to Phase 5).
- **Database Migration**: `prisma validate` and `prisma generate` executed; `ALTER TABLE` not executed against production DB.
- **Concurrency Integration Test**: Unit tests with mocked Prisma/Inventory/Sequence pass; live PostgreSQL concurrency tests require a running test DB.
