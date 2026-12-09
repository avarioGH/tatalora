# Transaction Scenarios

1. **Normal Cash Sale + Change**: Tendered Rp 100,000 for Rp 75,000 total -> `Payment` = 75,000, `change_due` = 25,000, `PosShift.expected_cash` += 75,000.
2. **QRIS Pending -> Webhook Success**: `SalesOrder` created as `PENDING_PROVIDER` -> webhook verifies signature & `provider_tx_id` -> `PAID` + stock issued + journal posted.
3. **Duplicate Checkout**: Same `idempotency_key` -> `409 Conflict` (or cached response), zero duplicate `SalesOrder` or `StockMovement`.
4. **Partial Return (Damaged)**: 1 of 2 items returned with `disposition: DAMAGED` -> proportional tax/discount refunded, `SalesOrder.sale_status = PARTIALLY_RETURNED`, stock moved to `DAMAGED` (not sellable).
