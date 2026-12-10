# Cross-Module Integration & Event Bus

Cross-module accounting and inventory state changes in Tatalora communicate through NestJS `EventEmitter2` (`@OnEvent(..., { async: false })`) receiving the caller's Prisma transaction handle (`tx`).

## Canonical Event Contracts

1. **`sales.completed`** (`SalesCompletedEvent`)
   - **Producer**: `PosService.processCheckout` inside `prisma.$transaction`.
   - **Payload**: `{ companyId, sourceEntityId, payload: { totalAmount, subtotalAmount, taxAmount, serviceFeeAmount, paidAmount, paymentMethod, cashAccountId, userId }, tx }`.
   - **Consumer (`AccountingListener.handleSalesCompleted`)**:
     - `Dr Kas/Bank (CashAccount.chart_of_account_id)` for `paidAmount`
     - `Dr Piutang Usaha (1-10100)` if `totalAmount - paidAmount > 0`
     - `Cr Pendapatan Penjualan (4-40001)` for `totalAmount - taxAmount`
     - `Cr PPN Keluaran (2-20500)` if `taxAmount > 0`
2. **`invoice.posted`** (`InvoicePostedEvent`)
   - **Producers**: `InvoiceService.postWithinTx`, `PurchasingService.createVendorBill`.
   - **Payloads**:
     - `SALES_INVOICE`: `Dr AR (1-10100)` = `total`, `Cr Revenue (4-40001)` = `total - tax`, optional `Cr PPN Keluaran (2-20500)` = `tax`.
     - `VENDOR_BILL`: `Dr Persediaan Barang (1-10200)` = `total - tax`, optional `Dr PPN Masukan (1-10500)` = `tax`, `Cr AP (2-20100)` = `total`.
     - `SALES_RETURN_REVENUE`: `Dr Retur Penjualan (4-40200)`, `Cr AR (1-10100)`.
3. **`payment.processed`** (`PaymentProcessedEvent`)
   - **Producers**: `PaymentService.create`, `PurchasingService.payVendorBill`.
   - **Payloads**:
     - `RECEIVABLE`: `Dr Cash/Bank COA`, `Cr AR (1-10100)`.
     - `PAYABLE`: `Dr AP (2-20100)`, `Cr Cash/Bank COA`.
     - `CUSTOMER_DEPOSIT`: `Dr Cash/Bank COA`, `Cr Uang Muka Penjualan (2-20400)`.
4. **`inventory.valuation`** (`InventoryValuationEvent`)
   - **Producers**: `DeliveryService.validate` (`COGS`), `PosService.processCheckout` (`COGS`), `PosService.processRefund` (`SALES_RETURN_COGS`), `DeliveryService.cancel` (`SALES_RETURN_COGS`), `InventoryService` adjustments, `ProductionService`.
   - **CRITICAL RULE**: Always emit INSIDE `prisma.$transaction` passing `tx` and `userId`, and never swallow exceptions in `try/catch`!
5. **AP Recognition Policy**:
   - `GOODS_RECEIPT` records physical quantity, `WarehouseStock`, `StockMovement`, and `FifoLayer` valuation (`InventoryService.receiveStock`).
   - `VENDOR_BILL` (`invoice.posted`) records GL `Dr Persediaan Barang / Cr Hutang Usaha`. Therefore `GOODS_RECEIPT` intentionally skips GL posting to avoid double inventory recognition.
