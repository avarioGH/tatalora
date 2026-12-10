---
name: tatalora-erp-core
description: >
  Master architectural and operational standard for the entire Tatalora ERP and
  Omnichannel platform, governing GL accounting integrity, Chart of Accounts,
  Sales, Purchasing, Inventory FIFO, Finance, Cash/Bank, Production, HR/Payroll,
  Reporting, Dashboard KPIs, Multi-Tenancy, and End-to-End Reconciliation.
---

# Tatalora Enterprise ERP Core Skill

Use this skill whenever designing, auditing, repairing, or extending any core Tatalora ERP module (`gl`, `accounting`, `finance`, `sales`, `crm`, `purchasing`, `inventory`, `production`, `hr`, `reports`, `analytics`, `auth`, or omnichannel integrations). For POS-specific checkout, shifts, outlets, terminals, and cashier workforce workflows, also load `.agents/skills/tatalora-pos/SKILL.md`.

## Non-Negotiable Enterprise Invariants

1. **Single Authoritative Source of Truth**: Every business entity (`Company`, `User`, `Warehouse`, `Product`, `Customer`, `Supplier`, `SalesOrder`, `DeliveryOrder`, `PurchaseOrder`, `GoodsReceipt`, `Invoice`, `Payment`, `FinanceTransaction`, `ChartOfAccount`, `JournalEntry`) has one canonical model and one authoritative owner service. Never duplicate master data or expose competing controllers on the same route prefix.
2. **Multi-Tenant Isolation**: Always derive `company_id` from verified JWT claims (`req.user.company_id || req.user.companyId`), never from client payloads, and scope every query, mutation, and subledger check by `company_id`.
3. **Balanced Double-Entry & Valid Actor UUIDs**: Every `JournalEntry` MUST satisfy `Total Debit == Total Credit` (tolerance <= `0.01`), post into an `OPEN` `AccountingPeriod`, use a valid UUID `User.id` for `created_by` (never hardcoded `'000000000000000000000000'`), and carry a deterministic `idempotency_key` (`${companyId}-${referenceType}-${referenceId}`).
4. **Atomic Transactional Synchronization**: Domain state transitions (`DeliveryService.validate`, `InvoiceService.post`, `PurchasingService.receiveGoods`, `PurchasingService.createVendorBill`, `PaymentService.create`, `PosService.processCheckout`, `PosService.processRefund`) MUST emit downstream accounting/inventory updates inside `prisma.$transaction` using `tx` (`async: false`), never swallowing errors in silent `try/catch` blocks.
5. **Single-Write Cash & Subledger Parity**: When `CashAccount.chart_of_account_id` is linked, `GlService.createJournalEntryWithinTx` updates `CashAccount.current_balance` once automatically; callers must never double-increment/decrement the same balance.
6. **Immutability of Posted Documents**: Posted invoices, validated deliveries, approved finance transactions, and posted journal entries are immutable; corrections use explicit reversal/credit-note/return workflows.
7. **No Fake UI Metrics**: Never render hardcoded `formatIDR(0)`, dummy percentages, or optimistic alerts claiming stock/revenue updated when the backend created a `DRAFT`/`WAITING` record.

## Progressive Disclosure Router

Load **only** the reference documents relevant to your current task:

### Core Architecture & Governance
- **Enterprise Architecture & Module Boundaries**: [references/enterprise-architecture.md](references/enterprise-architecture.md)
- **Cross-Module Integration & Event Bus**: [references/module-integration.md](references/module-integration.md)
- **Master Data & Single Source of Truth**: [references/master-data-governance.md](references/master-data-governance.md)
- **Event Processing & Idempotency**: [references/event-processing.md](references/event-processing.md)

### Financial, Accounting & Reporting Integrity
- **Accounting Integrity & PSAK COA**: [references/accounting-integrity.md](references/accounting-integrity.md)
- **Financial Transactions, Cash/Bank & Payments**: [references/financial-transactions.md](references/financial-transactions.md)
- **Reporting & Reconciliation Standards**: [references/reporting-reconciliation.md](references/reporting-reconciliation.md)

### Operations, Supply Chain & Workforce
- **Inventory & FIFO Valuation Integrity**: [references/inventory-integrity.md](references/inventory-integrity.md)
- **Sales & Purchase Lifecycles (B2B & POS)**: [references/sales-purchase-lifecycle.md](references/sales-purchase-lifecycle.md)
- **Production & Costing (BOM / WIP / COGS)**: [references/production-costing.md](references/production-costing.md)
- **Workforce, HR & Payroll Accounting**: [references/workforce-payroll.md](references/workforce-payroll.md)

### Security, Database, UI & Verification
- **Authorization & Multi-Tenant Security**: [references/authorization-security.md](references/authorization-security.md)
- **Database Safety & Migrations**: [references/database-migrations.md](references/database-migrations.md)
- **Frontend Data Integration Standards**: [references/frontend-data-integration.md](references/frontend-data-integration.md)
- **Testing & Golden Scenario Acceptance**: [references/testing-acceptance.md](references/testing-acceptance.md)
- **Autonomous Development & DoD Protocol**: [references/autonomous-development.md](references/autonomous-development.md)

## Task Routing Quick-Guide
- **GL / COA / Journals / Periods**: `accounting-integrity.md` + `event-processing.md`
- **Invoices / Payments / Cash & Bank**: `financial-transactions.md` + `sales-purchase-lifecycle.md`
- **Sales / Delivery / Purchasing / Stock**: `sales-purchase-lifecycle.md` + `inventory-integrity.md`
- **P&L / Balance Sheet / Dashboard / Audit**: `reporting-reconciliation.md` + `frontend-data-integration.md`
- **Tests / Verification / Release Gate**: `testing-acceptance.md` + `autonomous-development.md`
