# Master Data Governance & Single Source of Truth

All Tatalora modules share a single tenant-isolated master data core:

- **Company (`Company`)**: Tenant boundary (`id`, `currency`, `timezone`). Never derive tenant identity from client body; always take `req.user.company_id || req.user.companyId`.
- **Users & Access (`User`, `Role`, `Permission`, `UserWarehouseAccess`)**:
  - `User.id` is a PostgreSQL `@db.Uuid`. Every `JournalEntry.created_by`, `FinanceTransaction.created_by`, and `AuditLog.user_id` referencing `User.id` MUST be a valid existing UUID belonging to a real user (resolved via `GlService.resolveActorUserId` when background/event callers omit `userId`).
- **Locations & Warehouses (`Warehouse`, `PosOutlet`, `PosTerminal`)**:
  - `PosOutlet` references `Warehouse` rather than cloning stock tables. All stock balances stay in `WarehouseStock` and `FifoLayer`.
- **Products & Categories (`Product`, `Category`, `Unit`, `ProductUnit`, `Brand`)**:
  - Single catalog shared across Inventory, Purchasing, Sales Orders, Deliveries, Invoices, Production BOMs, and POS.
- **Partners (`Customer`, `Supplier`)**:
  - Single B2B/POS partner tables. `SalesOrder` & AR `Invoice` link to `Customer`; `PurchaseOrder`, `GoodsReceipt`, & AP `Invoice` (`VENDOR_BILL`) link to `Supplier`.
- **Chart of Accounts & Cash Accounts (`ChartOfAccount`, `CashAccount`)**:
  - Every active `CashAccount` SHOULD link 1:1 to a dedicated `ChartOfAccount` (`chart_of_account_id`) so bank/cash operational balances and GL account balances remain identical.
