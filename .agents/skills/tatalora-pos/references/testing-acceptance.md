# Testing & Acceptance Standards

- **Required Test Layers**: Unit (pricing/tax/cash math), Integration (Prisma transactions, inventory deduction, accounting events, RBAC/tenant isolation), Concurrency (last-unit stock race, duplicate checkout idempotency), E2E (Playwright cashier & shift flows).
- **Critical Scenarios**: Cash + change, QRIS pending/success/failure + duplicate webhook, split payment, partial/full refund with restock vs. damaged disposition, unauthorized discount/refund, cross-tenant access block, shift closing discrepancy.
- **Definition of Done**: Server validation, RBAC, tenant isolation, `Decimal` math, `InventoryService` + accounting events, error recovery, and passing tests.
