# POS Audit Checklist

- [ ] Tenant isolation (`company_id` from JWT) enforced on all queries/mutations
- [ ] Outlet & terminal authorization verified
- [ ] Server-side price, discount, tax, and total recomputation
- [ ] `Decimal` / minor-unit math (no `Float`)
- [ ] `idempotency_key` deduplication on checkout & payments
- [ ] Active `PosShift` validation & `expected_cash` reconciliation
- [ ] `InventoryService` negative-stock policy respected
- [ ] `CashAccount` mapped per payment method (not `findFirst()`)
- [ ] Accounting events (`sales.completed`, `inventory.valuation`) idempotent
- [ ] AuditLog recorded for all financial/inventory mutations
