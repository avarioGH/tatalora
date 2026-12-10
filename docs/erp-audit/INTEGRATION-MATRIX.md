# TATALORA — CROSS-MODULE INTEGRATION MATRIX

| Business Operation | Stock (`WarehouseStock` + FIFO) | Operational Subledger | GL Double-Entry (`JournalEntry`) | Cash (`CashAccount`) | Verified In |
| --- | --- | --- | --- | --- | --- |
| Purchase Order `CONFIRMED` | None | `PurchaseOrder` created | None | None | Golden Scenario A |
| Goods Receipt `receiveGoods` | `+qty`, `+FIFO layer` at PO cost | `GoodsReceipt VALIDATED`, `StockMovement` | Skipped (recognized at Vendor Bill to prevent double inventory) | None | Golden Scenario A |
| Vendor Bill `createVendorBill` | None | `Invoice` (`type='AP'`, `POSTED`) | `Dr 1-10200 Persediaan [+ Dr 1-10500 PPN Masukan] / Cr 2-20100 Hutang Usaha` | None | Golden Scenario A |
| AP Payment `payVendorBill` | None | `Payment`, `PaymentAllocation`, `FinanceTransaction (Cash Out)`, Bill `PARTIALLY PAID`/`PAID` | `Dr 2-20100 Hutang Usaha / Cr Kas/Bank COA` | `-amount` once via GL | Golden Scenario B |
| POS Sale `processCheckout` | `-qty`, FIFO consumed (`COGS`) | `SalesOrder (POS COMPLETED)`, `Payment`, `FinanceTransaction (Income)` | `Dr Kas/Bank / Cr 4-40001 Pendapatan [+ Cr 2-20500 Pajak]` + `Dr 5-50000 HPP / Cr 1-10200 Persediaan` | `+total` once via GL | Golden Scenario C + Tax Test |
| POS Return `processRefund (RESTOCK)` | `+qty`, FIFO restored at sold cost | `SalesOrder (RETURNED/PARTIALLY_RETURNED)`, `FinanceTransaction (Cash Out)` | `Dr 4-40200 Retur [+ Dr 2-20500 Pajak] / Cr Kas/Bank` + `Dr 1-10200 Persediaan / Cr 5-50000 HPP` | `-refund` once via GL | Golden Scenario F |
| Sales Order `CONFIRMED` | None | `SalesOrder (CONFIRMED)` | None | None | Golden Scenario D |
| Delivery Draft `WAITING` | None | `DeliveryOrder (WAITING)` | None | None | Code Inspection |
| Delivery Validate `DONE` (or `autoValidate=true`) | `-qty`, FIFO consumed (`COGS`) | `DeliveryOrder (DONE)`, `SO.delivery_status` | `Dr 5-50000 HPP / Cr 1-10200 Persediaan` (inside `$transaction`) | None | Golden Scenario D |
| AR Sales Invoice `POSTED` | None | `Invoice (AR POSTED)`, `SO.invoice_status` | `Dr 1-10100 Piutang Usaha / Cr 4-40001 Pendapatan [+ Cr 2-20500 PPN Keluaran]` | None | Golden Scenario D |
| AR Customer Receipt `PaymentService.create` | None | `Payment`, `PaymentAllocation`, `FinanceTransaction (Cash In)`, Invoice `PARTIALLY PAID`/`PAID` | `Dr Kas/Bank COA / Cr 1-10100 Piutang Usaha` | `+amount` once via GL | Golden Scenario E |
| Manual Cash In / Cash Out (`FinanceService`) | None | `FinanceTransaction (Approved)` | `Dr Kas/Bank / Cr Income` or `Dr Expense / Cr Kas/Bank` | Adjusted once via GL | Tax & Cash Test |
