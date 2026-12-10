# TATALORA — MASTER REMEDIATION BACKLOG

| ID | Severity | Area | Issue Summary | Status |
| --- | --- | --- | --- | --- |
| ERP-001 | P0 | GL / Frontend COA | Hardcoded `formatIDR(0)` & missing balance aggregation in `GET /gl/accounts` | **DONE** |
| ERP-002 | P0 | GL / UUID FK | `'000000000000000000000000'` fallback broke PostgreSQL UUID FK on automated journals + timestamp journal_no collision | **DONE** |
| ERP-003 | P0 | Invoices | Duplicate `InvoicesController` shadowed `InvoiceController`, bypassing `invoice.posted` GL posting + frontend `.catch(console.error)` | **DONE** |
| ERP-004 | P0 | Delivery / COGS | `WAITING` DO creation claimed stock deducted; `DeliveryService.validate` swallowed `inventory.valuation` outside `$transaction`; duplicate route in `SalesController` | **DONE** |
| ERP-005 | P0 | COA / P&L / BS | Missing PSAK COA seeding at registration; code drift; `Retur Penjualan` normal balance bug; P&L classified `Beban Pokok Pendapatan` as Revenue; Balance Sheet skipped PSAK accounts & Net Profit | **DONE** |
| ERP-006 | P0 | Finance Cash | Double `CashAccount.current_balance` updates in `createCashIn` / `createCashOut`; `'000000000000000000000000'` in `getCashReconciliation` | **DONE** |
| ERP-007 | P1 | POS Checkout & Refund | POS tax/service-fee settings parity; `PosService.processRefund` restock + cash + COGS + revenue reversal; priority loop for `4-40200` | **DONE** |
| ERP-008 | P1 | Dashboard & Reconcile | `AnalyticsService` cashPosition/FIFO value/lowStock; new `ReconciliationService` (`GET /gl/reconciliation`) | **DONE** |
| ERP-009 | P1 | HomeLauncher | Fixed `frontend/src/app/page.tsx` endpoint paths & envelope extraction (`/finance/invoices`, `/sales/deliveries`) | **DONE** |
| ERP-010 | P1 | Legacy Tests | `backend/src/crm/quotation/sales-phase-b1.spec.ts` pre-existing missing `AuditService` provider mock | **OPEN (Pre-existing)** |
| ERP-011 | P0 | Live PostgreSQL E2E | Execute `prisma migrate status`, `prisma db seed` / live DB Golden Scenario integration test against active PostgreSQL | **BLOCKED (P1001)** |
