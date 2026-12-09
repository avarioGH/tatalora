# Tatalora POS — Development Roadmap

- **Phase 0 — Critical Security & Data Integrity**: Add DTOs (`class-validator`), server-side price/tax/total recomputation, `Decimal` migration for `PosShift`, `CashAccount` mapping by payment method, and `SequenceService` for payment/finance numbers.
- **Phase 1 — Outlet, Terminal & Permission Foundation**: Introduce `Outlet` (linked to `Warehouse`) and `Terminal` models, outlet-level RBAC, and `pos_shift_id` on `SalesOrder`.
- **Phase 2 — PIC, Workforce, Scheduling & Shift Management**: Connect `PosShift` with cash-in/out, expected cash, blind close, discrepancy approval, and PIC/HR schedules.
- **Phase 3 — Catalog, Pricing, Cart & Hold Orders**: Server-backed hold/resume orders, multi-unit conversion, and deterministic promotion engine.
- **Phase 4 — Payment, Checkout & Receipt Reliability**: Split payments, QRIS/gateway webhook verification, and receipt templates.
- **Phase 5 — Inventory & Accounting Integration**: Configurable negative-stock policy, concurrency-safe stock deduction, and full tax/COGS journal reconciliation.
- **Phase 6 — Returns, Refunds, Exchanges & Cash Reconciliation**: Linked return/refund workflows with stock disposition (`RESTOCK`, `DAMAGED`, etc.) and X/Z-reports.
- **Phase 7 — Customer, Membership & Loyalty**: Auditable points/store credit ledger and AR credit limits.
- **Phase 8 — Specialized Business Profiles**: Capability flags for F&B, Wholesale, Pharmacy, Electronics, Salon.
- **Phase 9 — Hardware, Offline & Synchronization**: ESC/POS, HID scanner, and idempotent offline queue.
- **Phase 10 — Analytics, UI/UX Refinement & Production Readiness**: Full E2E/concurrency test suite and reconciliation dashboards.
