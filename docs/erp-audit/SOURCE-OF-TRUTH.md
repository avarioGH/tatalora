# TATALORA — SINGLE SOURCE OF TRUTH GOVERNANCE

| Business Concept | Authoritative Prisma Model | Authoritative Mutation Service | Consumers |
| --- | --- | --- | --- |
| Legal Tenant | `Company` | `AuthService`, `CompanyService` | All modules via JWT `company_id` |
| Identity & Actor FK | `User` (`@db.Uuid`) | `UsersService`, `GlService.resolveActorUserId` | `JournalEntry`, `FinanceTransaction`, `AuditLog`, `PosShift` |
| Stock Warehouse | `Warehouse` | `InventoryService` | Purchasing GRN, Delivery, POS Outlets, Manufacturing |
| Stock Quantity & Availability | `WarehouseStock` | `InventoryService.receiveStock` / `issueStock` / `reserveStock` | Sales, Delivery, POS, Dashboard, Reconciliation |
| Stock FIFO Cost Layers | `InventoryCostLayer`, `CostLayerConsumption` | `fifo.engine.ts` via `InventoryService` | COGS Valuation, Delivery Reversal, POS Refund, Dashboard Inventory Value |
| Sales Revenue Recognition (AR) | `Invoice` (`type: 'AR'`), `JournalEntry` | `InvoiceService.postWithinTx` -> `AccountingListener` | B2B Invoicing, AR Aging, P&L, Balance Sheet |
| POS Revenue & Immediate Cash | `SalesOrder` (`channel: 'POS'`), `JournalEntry` | `PosService.processCheckout` -> `AccountingListener` | POS History, Shift Summary, P&L, CashAccount |
| AP & Inventory Financial Recognition | `Invoice` (`type: 'AP'`), `JournalEntry` | `PurchasingService.createVendorBill` / `InvoiceService` -> `AccountingListener` | Purchasing, AP Aging, Balance Sheet |
| Cash & Bank Balance | `CashAccount` + `ChartOfAccount` (`chart_of_account_id`) | `GlService.createJournalEntryWithinTx` | Finance, Payments, POS, Dashboard, Cash Reconciliation |
| Account Balances & Financial Statements | `JournalEntry` (`status IN ('Posted', 'Reversed')`) + `JournalEntryItem` | `GlService`, `FinanceService`, `ReconciliationService` | COA (`/finance/accounting`), Trial Balance, P&L, Balance Sheet |
