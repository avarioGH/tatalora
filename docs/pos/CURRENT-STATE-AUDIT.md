# Tatalora POS — Current State Audit

## 1. Maturity Scorecard: 28 / 100

| Dimension | Score | Max | Notes |
| :--- | :---: | :---: | :--- |
| Functional Completeness | 5 | 15 | Checkout, history, basic shift open/close exist; hold, refund, cash-drawer, settings, terminals missing |
| Transaction & Financial Correctness | 4 | 20 | `prisma.$transaction` & idempotency exist, but client-trusted prices/totals, `Float` in `PosShift`, `findFirst()` CashAccount |
| Inventory & Accounting Integration | 7 | 15 | Calls `InventoryService.issueStock` & emits `sales.completed` / `inventory.valuation`, but `allowNegative: true` hardcoded |
| Security & Tenant Isolation | 6 | 15 | `JwtAuthGuard` + `PermissionsGuard` + `company_id` scoping present, but no DTO validation (`data: any`) or outlet/terminal RBAC |
| UI/UX & Operational Readiness | 4 | 15 | 11 frontend routes exist, but 5+ (`cash-drawer`, `refund`, `hold-order`, `settings`, `closing-shift`) lack backend APIs |
| Testing & Observability | 2 | 10 | `AuditLog` on checkout exists; no dedicated POS unit/integration/E2E tests verified |
| Offline & Hardware Readiness | 0 | 10 | No offline queue, no hardware adapter |

## 2. Critical & Major Findings

- **POS-P0-01 (P0 — Financial Integrity)**: `PosService.processCheckout` (`backend/src/pos/pos.service.ts:24-120`) accepts `data: any` and trusts client-supplied `item.price`, `subtotal`, `tax`, `total`, and `paidAmount`.
- **POS-P0-02 (P0 — Accounting/Cash Accuracy)**: `PosService.processCheckout` (`backend/src/pos/pos.service.ts:142-144`) resolves `cashAccount` via `tx.cashAccount.findFirst({ where: { company_id: companyId } })` regardless of `paymentMethod` (Cash, QRIS, Debit, Credit all hit the same account).
- **POS-P0-03 (P0 — Monetary Precision)**: `PosShift` (`backend/prisma/schema.prisma:1803-1804`) uses `Float` for `starting_cash` and `ending_cash`.
- **POS-P1-01 (P1 — Inventory Integrity)**: `PosService.processCheckout` (`backend/src/pos/pos.service.ts:133`) hardcodes `allowNegative: true` in `inventoryService.issueStock`.
- **POS-P1-02 (P1 — Shift Reconciliation)**: `PosService.openShift` / `closeShift` (`backend/src/pos/pos.service.ts:290-326`) do not compute `expected_cash` or `discrepancy`, and `SalesOrder` is not linked to `pos_shift_id`.
- **POS-P1-03 (P1 — Concurrency / Numbering)**: `payment_number: 'PAY-' + Date.now()` and `transaction_no: 'TRX-' + Date.now()` (`backend/src/pos/pos.service.ts:151,173`) risk collisions under concurrent requests.
- **POS-P1-04 (P1 — Missing Backend APIs)**: Frontend routes `cash-drawer`, `closing-shift`, `hold-order`, `refund`, and `settings` have no corresponding backend endpoints in `PosController`.
