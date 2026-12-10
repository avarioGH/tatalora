# Inventory & FIFO Valuation Integrity

## Single Stock Mutation Path
All inventory increases and decreases MUST go through `InventoryService`:
- `receiveStock(tx, dto)`: increments `WarehouseStock.current_stock`, records positive `StockMovement` (with `reference_type`, `reference_id`, `unit_cost`), and creates a `FifoLayer` (`initial_qty`, `remaining_qty`, `unit_cost`).
- `issueStock(tx, dto)`: acquires row lock on `WarehouseStock`, validates `current_stock >= qty` unless `allowNegative === true`, decrements `WarehouseStock.current_stock`, consumes `FifoLayer`s in FIFO order (`fifo.engine.ts`), records negative `StockMovement`, and returns `{ consumedCost }`.

## Valuation & COGS Rules
- Every outbound stock issuance tied to sales (`DELIVERY` or `POS_SALE`) MUST emit `inventory.valuation` (`type: 'COGS'`, `totalValue: consumedCost`, `tx`) inside the same transaction whenever `consumedCost > 0`.
- Every sales return (`POS_RETURN` or cancelled validated `DELIVERY` with `disposition === 'RESTOCK'`) MUST restore `WarehouseStock` + `FifoLayer` at original consumed unit cost and emit `inventory.valuation` (`type: 'SALES_RETURN_COGS'`, `totalValue: restoredCost`, `tx`).
- **Draft vs Validated Documents**:
  - Creating a `DeliveryOrder` with status `WAITING` / `DRAFT` MUST NOT reduce `WarehouseStock`.
  - Validating a `DeliveryOrder` (`status -> 'DONE'`) reduces stock and posts COGS.
  - UI creation flows must make Draft vs Immediate Validation explicit so operators never think stock decreased on a `WAITING` draft.
- `PurchasingService.receiveGoods` receives stock into `WarehouseStock` + `FifoLayer` at `poItem.unit_price`, while `VENDOR_BILL` posts the GL Debit to Inventory (`1-10200`) / Credit to AP (`2-20100`).
