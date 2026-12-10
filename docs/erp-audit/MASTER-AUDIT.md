# TATALORA ENTERPRISE ERP — MASTER AUDIT REPORT

**Date**: 2026-12-10
**Scope**: Full-platform architectural, accounting, inventory, sales/purchasing, POS, reporting, and multi-tenant integrity audit & remediation.
**Triggering Incident**: B2B Sales -> Delivery -> Invoice user flow failed to increment Revenue, deduct Stock, or update non-zero balances on `Daftar Akun` (`/finance/accounting`).

## Executive Root-Cause Summary

Inspection of source code across NestJS 11 (`backend/`), Prisma 6 PostgreSQL schema (`backend/prisma/schema.prisma`), and Next.js 16 App Router (`frontend/`) confirmed **8 concrete P0/P1 defects**:

1. **P0-ERP-01 — Hardcoded `formatIDR(0)` & Missing GL Balance Aggregation (`Daftar Akun`)**
   - `frontend/src/app/finance/accounting/page.tsx:359` rendered `{formatIDR(0)}` on every COA row.
   - `backend/src/gl/gl.controller.ts` `GET /gl/accounts` queried raw `ChartOfAccount` rows without aggregating posted `JournalEntryItem` balances or rolling up children to header rows.
   - **Status**: FIXED (`GlService.getAccountsWithBalances` + `frontend/src/app/finance/accounting/page.tsx`).

2. **P0-ERP-02 — Invalid Non-UUID `'000000000000000000000000'` Fallback Broke Journal Creation**
   - `JournalEntry.created_by` and `FinanceTransaction.created_by` are `@db.Uuid` FKs referencing `User(id)`.
   - `GlService.createJournalEntryWithinTx`, `PaymentService.create`, `PurchasingService.payVendorBill`, and `FinanceService.getCashReconciliation` passed `'000000000000000000000000'` when `userId` was omitted (all `AccountingListener` handlers omitted `userId`), causing PostgreSQL UUID/FK exceptions.
   - Additionally `JNL-${Date.now()}` lacked collision entropy for multi-journal transactions.
   - **Status**: FIXED (`GlService.resolveActorUserId` + event payload `userId` propagation + random journal suffix).

3. **P0-ERP-03 — Duplicate `@Controller('finance/invoices')` Bypassed GL Posting**
   - `FinanceModule` mounted `InvoicesController` alongside `InvoiceModule`'s `InvoiceController` on the same route prefix `'finance/invoices'`.
   - `InvoicesController.postInvoice` only flipped `status = 'POSTED'` without calling `InvoiceService.post()`, updating `SalesOrder.invoice_status`, or emitting `invoice.posted`.
   - `frontend/src/app/sales/invoices/create/page.tsx:402` masked errors with `.catch(console.error)`.
   - **Status**: FIXED (`InvoicesController` removed from `FinanceModule`; `InvoiceController` + `InvoiceService.postWithinTx` consolidated; frontend error swallowing removed).

4. **P0-ERP-04 — Misleading Delivery Creation, Swallowed COGS & Duplicate `/sales/deliveries`**
   - `frontend/src/app/sales/deliveries/create/page.tsx` created `WAITING` drafts while alerting users that stock was automatically deducted.
   - `DeliveryService.validate` emitted `inventory.valuation` (`COGS`) outside `prisma.$transaction` inside a warning-only `try/catch`, silently dropping HPP/Inventory Asset journals on failure.
   - `SalesController` shadowed `/sales/deliveries` routes ahead of `DeliveryController`.
   - **Status**: FIXED (`autoValidate: true` option & clear Draft vs Immediate Validate buttons; atomic `tx` event inside `$transaction`; duplicate routes removed from `SalesController`).

5. **P0-ERP-05 — PSAK COA Code Drift, Contra-Account Normal Balance & P&L Misclassification**
   - `AuthService.seedDefaultCompanyAccounts` only queried legacy code `'1101'` without running `CoaService.ensureStandardAccounts`.
   - `AccountingListener` used legacy `1-1200`/`4-1000`/`1-1300` before `1-10100`/`4-40001`/`1-10200`.
   - `CoaService.ensureStandardAccounts` reused `'Pendapatan' (Credit)` for `'4-40200 Retur Penjualan' (Debit)`, and `FinanceService.getProfitLossReport` matched `typeName.includes('PENDAPATAN')` on `'5-50000 Beban Pokok Pendapatan'`, adding COGS to Revenue instead of subtracting it.
   - `FinancialReportService.getBalanceSheet` checked English `'ASSET'`/`'LIABILIT'` codes and missed Indonesian PSAK accounts + Current Year Earnings.
   - **Status**: FIXED across `CoaService`, `AuthService`, `AccountingListener`, `FinanceService`, and `FinancialReportService`.

6. **P0-ERP-06 — Double CashAccount Balance Updates & Missing POS Tax/Service-Fee/Refund Accounting**
   - `FinanceService.createCashIn`/`createCashOut` manually incremented/decremented `CashAccount.current_balance` even when `GlService.createJournalEntryWithinTx` also updated it via `chart_of_account_id`.
   - `PosService.processCheckout` ignored `PosSetting` tax (`tax_enabled`, `tax_rate_percent`) and service fee (`service_fee_enabled`, `service_fee_percent`), and `PosService.processRefund` omitted FIFO stock restoration, cash-out ledger, COGS reversal, and `Retur Penjualan` GL posting (plus array `in` query picked `4-40001` instead of `4-40200`).
   - **Status**: FIXED.

7. **P1-ERP-07 — Dashboard KPI Valuation & Reconciliation Visibility**
   - `AnalyticsService.getDashboardKPIs` used monthly cash inflow instead of `CashAccount` balance, flat purchase_price instead of FIFO layers, and hardcoded `lowStock: []`.
   - **Status**: FIXED + `ReconciliationService` (`GET /gl/reconciliation`) added.

8. **Live Verification Blocker Remaining**: Remote Supabase PostgreSQL connectivity (`P1001` from local workstation) blocks live DB migration/SQL execution in this environment; all service, FIFO, and GL invariants are verified via isolated/stateful Jest suites and production builds.
