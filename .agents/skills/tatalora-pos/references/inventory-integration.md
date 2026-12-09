# Inventory Integration

## 1. Authoritative Stock Source
- POS must call `InventoryService.issueStock` / `InventoryService.receiveStock` against the outlet's assigned `warehouse_id`.
- Never maintain a separate POS stock table.

## 2. Negative Stock Policy
- Respect `outlet` / `company` setting (`allowNegative: boolean`). Do not hardcode `allowNegative: true`.
- Under concurrency, use row-level locking or atomic conditional updates (`WHERE qty >= requested`) to prevent overselling the last unit.

## 3. Multi-Unit & Bundles
- Convert sale unit to canonical base unit using explicit `conversion_factor` before calling `issueStock`.
- Preserve `sale_unit` and `conversion_factor` snapshot on `SalesOrderItem`.
- For bundles/kits, deduct component SKUs atomically.

## 4. Returns Disposition
- Returned items must specify disposition: `RESTOCK` (returns to sellable `WarehouseStock`), `DAMAGED`, `QUARANTINE`, or `WRITE_OFF`.
- Never auto-restock damaged goods into sellable inventory.
