# Finance, Accounting & Tax Integration

## 1. Monetary Precision
- Use `Decimal` (Prisma `Decimal`) or integer minor units (e.g., IDR/cents) for all prices, taxes, discounts, cash counts, and totals. Never use `Float`.

## 2. Journal Posting Rules
- Emit `sales.completed` and `inventory.valuation` (COGS) events within the transaction boundary.
- Separate: Gross Sales, Discounts, Net Sales, Tax Liability (PPN), Cash/Bank/Clearing, AR, and COGS/Inventory.
- Prevent duplicate journal posting using idempotent reference keys (`VAL-POS-${salesOrder.id}`).

## 3. Indonesian Tax (PPN) & Rounding
- Support configurable tax-inclusive and tax-exclusive pricing per outlet/organization.
- Never hardcode tax rates; read from tax configuration and snapshot `tax_rate` & `tax_amount` on `SalesOrderItem`.
