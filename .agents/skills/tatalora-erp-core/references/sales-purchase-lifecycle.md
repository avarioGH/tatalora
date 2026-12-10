# Sales & Purchase Lifecycles (B2B & POS)

## B2B Sales-to-Cash Flow
1. **Quotation (`Quotation`)**: `DRAFT -> SENT -> CONVERTED` (creates `CONFIRMED` `SalesOrder`). No stock or GL impact.
2. **Sales Order (`SalesOrder`)**: `DRAFT -> CONFIRMED`. Tracks `delivery_status` (`PENDING`, `PARTIAL`, `DELIVERED`) and `invoice_status` (`UNINVOICED`, `PARTIAL`, `INVOICED`). No stock or GL impact until Delivery/Invoice.
3. **Delivery Order (`DeliveryOrder`)**:
   - `WAITING`/`DRAFT`: Draft document; zero stock/GL impact.
   - `DONE` (`DeliveryService.validate`): Locks SO, checks remaining deliverable qty, calls `InventoryService.issueStock`, recalculates `SO.delivery_status`, and emits `inventory.valuation (COGS)` inside `tx`.
4. **AR Sales Invoice (`Invoice`, `type: 'AR'`)**:
   - `DRAFT`: Editable draft; zero GL impact.
   - `POSTED` (`InvoiceService.create` auto-post or `InvoiceService.post`): Locks SO, validates billable qty, sets `status = 'POSTED'`, recalculates `SO.invoice_status`, and emits `invoice.posted (SALES_INVOICE)` inside `tx` -> `Dr AR (1-10100) / Cr Sales Revenue (4-40001) [+ Cr PPN Keluaran (2-20500)]`.
5. **Customer Receipt (`PaymentService.create`)**:
   - Allocates cash/bank receipt against `POSTED`/`PARTIALLY PAID` invoice -> updates `paid_amount`, `remaining_amount`, `status`, creates `FinanceTransaction (Cash In)`, and emits `payment.processed (RECEIVABLE)` -> `Dr Cash/Bank / Cr AR`.

## Purchase-to-Pay Flow
1. **RFQ / PO (`PurchaseOrder`)**: `DRAFT -> CONFIRMED`.
2. **Goods Receipt (`PurchasingService.receiveGoods`)**: Creates `VALIDATED` `GoodsReceipt`, calls `InventoryService.receiveStock` (adds `WarehouseStock` + `FifoLayer` at `poItem.unit_price`), updates `PO.receipt_status`.
3. **Vendor Bill (`PurchasingService.createVendorBill` or `InvoiceService.create` `type: 'AP'`)**: Posts `AP` invoice (`POSTED`), updates `PO.bill_status`, emits `invoice.posted (VENDOR_BILL)` -> `Dr Inventory (1-10200) [+ Dr PPN Masukan] / Cr AP (2-20100)`.
4. **Supplier Payment (`PurchasingService.payVendorBill` or `PaymentService.create`)**: Reduces `Invoice.remaining_amount`, creates `FinanceTransaction (Cash Out)`, emits `payment.processed (PAYABLE)` -> `Dr AP / Cr Cash/Bank`.

## POS Omnichannel Flow
- **Checkout (`PosService.processCheckout`)**: Resolves `PosSetting` (`tax_enabled`, `tax_rate_percent`, `service_fee_enabled`, `service_fee_percent`, `allow_negative_stock`), computes server-authoritative totals, resolves `PosPaymentMapping` -> `CashAccount`, creates `SalesOrder` (`COMPLETED`), calls `issueStock`, creates `Payment` + `PaymentAllocation` + `FinanceTransaction`, and emits `sales.completed` + `inventory.valuation (COGS)` in `tx`.
- **Return/Refund (`PosService.processRefund`)**: Validates remaining returnable qty, restores `WarehouseStock` + `FifoLayer` if `RESTOCK`, creates `Cash Out` `FinanceTransaction`, posts `Dr Retur Penjualan (4-40200) / Cr Cash/Bank` + `SALES_RETURN_COGS` (`Dr Persediaan / Cr HPP`) in `tx`.
