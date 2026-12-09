---
name: tatalora-pos
description: >
  Domain-specific engineering and operational standards for Tatalora POS,
  including checkout, transactions, payments, inventory, accounting,
  workforce, PIC, scheduling, cash management, outlets, terminals,
  business profiles, settings, security, hardware, and POS UI/UX.
---

# Tatalora POS Master Skill

Use this skill whenever working on Tatalora POS, cashier operations, checkout, payments, outlets, terminals, workforce, PIC, scheduling, shifts, cash management, receipts, refunds, POS inventory, POS settings, or POS reporting.

## Non-Negotiable Engineering Invariants

1. **Single Authoritative Source of Truth**: Reuse Tatalora's existing `Product`, `Warehouse`, `WarehouseStock`, `Customer`, `SalesOrder`, `Payment`, `FinanceTransaction`, `JournalEntry`, and `User`/`Employee` domains. Never duplicate master data.
2. **Multi-Tenant Isolation**: Every query, mutation, and event must scope by `company_id` (derived from verified JWT `req.user.company_id`, never trusted from client payload) and enforce outlet/terminal authorization.
3. **Server-Side Authority**: Never trust client-supplied prices, discounts, tax amounts, or totals. Recompute and validate all monetary values server-side using `Decimal` or integer minor units (never `Float`).
4. **Transactional & Event Integrity**: Wrap local DB mutations (`SalesOrder`, `InventoryService.issueStock`, `Payment`, `AuditLog`) in `prisma.$transaction`. External payment gateways must use recoverable async/webhook state machines—never assume external APIs share a local DB transaction.
5. **Immutability of Completed Sales**: Never edit a completed `SalesOrder`. Use explicit reversal, return, exchange, or refund workflows linked to the original transaction.
6. **Idempotency**: All checkout, payment, and offline-sync endpoints must enforce `idempotency_key` deduplication.

## Progressive Disclosure Router

Load **only** the reference files relevant to your current task:

### Core Architecture & Transactions
- **POS Architecture & Entity Boundaries**: [references/pos-architecture.md](references/pos-architecture.md)
- **Transaction Lifecycle & State Machines**: [references/transaction-lifecycle.md](references/transaction-lifecycle.md)
- **Checkout & Payment Processing (Cash, QRIS, Split)**: [references/checkout-payment.md](references/checkout-payment.md)

### Inventory & Finance Integration
- **Inventory & Stock Movement Integration**: [references/inventory-integration.md](references/inventory-integration.md)
- **Finance, Accounting & Tax (PPN) Posting**: [references/finance-accounting.md](references/finance-accounting.md)

### Operations, Workforce & Store Setup
- **Workforce, PIC & Scheduling**: [references/workforce-pic-scheduling.md](references/workforce-pic-scheduling.md)
- **Shift & Cash Drawer Management**: [references/shift-cash-management.md](references/shift-cash-management.md)
- **Store, Outlet & Terminal Management**: [references/store-terminal-management.md](references/store-terminal-management.md)

### Catalog, Pricing, Customers & Profiles
- **Product, Pricing, Discounts & Promotions**: [references/product-pricing-promotion.md](references/product-pricing-promotion.md)
- **Customer, Membership & Loyalty**: [references/customer-loyalty.md](references/customer-loyalty.md)
- **Business & Industry Profiles**: [references/business-profiles.md](references/business-profiles.md)
- **POS Settings Hierarchy**: [references/pos-settings.md](references/pos-settings.md)

### Hardware, Offline, Security, UI/UX & Reporting
- **Hardware Integration (Printers, Scanners, Scales)**: [references/hardware-integration.md](references/hardware-integration.md)
- **Offline Operation & Synchronization**: [references/offline-synchronization.md](references/offline-synchronization.md)
- **Security, RBAC & Audit Logging**: [references/security-permissions.md](references/security-permissions.md)
- **POS UI/UX Design & Anti-AI-Slop Standards**: [references/ui-ux-design.md](references/ui-ux-design.md)
- **Reporting & Analytics**: [references/reporting-analytics.md](references/reporting-analytics.md)
- **Testing & Acceptance Standards**: [references/testing-acceptance.md](references/testing-acceptance.md)

### Checklists & Examples
- **Audit Checklist**: [checklists/pos-audit-checklist.md](checklists/pos-audit-checklist.md)
- **Production Readiness**: [checklists/production-readiness.md](checklists/production-readiness.md)
- **Feature Acceptance (DoD)**: [checklists/feature-acceptance.md](checklists/feature-acceptance.md)
- **Transaction Scenarios**: [examples/transaction-scenarios.md](examples/transaction-scenarios.md)
- **Permission Matrix**: [examples/permission-matrix.md](examples/permission-matrix.md)
- **Business Configurations**: [examples/business-configurations.md](examples/business-configurations.md)
- **UI Layout Patterns**: [examples/ui-layout-patterns.md](examples/ui-layout-patterns.md)

## Task Routing Quick-Guide

- **Checkout / Cart / Payment**: Load `transaction-lifecycle.md` + `checkout-payment.md`.
- **Shift / Cash Drawer / Reconciliation**: Load `shift-cash-management.md` + `security-permissions.md`.
- **Employee / PIC / Schedule**: Load `workforce-pic-scheduling.md` + `security-permissions.md`.
- **Inventory / Stock / Multi-unit**: Load `inventory-integration.md` + `product-pricing-promotion.md`.
- **Accounting / Journal / Tax**: Load `finance-accounting.md`.
- **UI / Frontend POS**: Load `ui-ux-design.md` + `examples/ui-layout-patterns.md` + relevant domain reference.
- **Settings / Outlets / Terminals**: Load `pos-settings.md` + `store-terminal-management.md`.
