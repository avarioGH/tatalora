# Enterprise Architecture & Module Boundaries

Tatalora is a modular NestJS 11 + Prisma 6 + PostgreSQL backend paired with a Next.js 16 App Router + React 19 + Tailwind CSS v4 + shadcn/Radix UI frontend.

## Module Ownership Rules

| Domain | Authoritative Backend Service(s) | Authoritative Route Prefix | Canonical Entities |
| --- | --- | --- | --- |
| Identity & Tenant | `AuthService`, `UsersService` | `/auth`, `/users`, `/roles` | `Company`, `User`, `Role`, `Permission`, `UserCompanyAccess`, `UserWarehouseAccess` |
| Chart of Accounts & GL | `GlService`, `CoaService`, `AccountingListener`, `ReconciliationService` | `/gl`, `/accounting` | `AccountType`, `ChartOfAccount`, `JournalEntry`, `JournalEntryItem`, `JournalReversal`, `AccountingPeriod` |
| Finance, Cash & Bank | `FinanceService`, `PeriodService`, `BankReconciliationService` | `/finance` | `CashAccount`, `FinanceCategory`, `FinanceTransaction`, `FinanceTransactionItem` |
| Invoicing & Payments | `InvoiceService`, `PaymentService` | `/finance/invoices`, `/finance/payments` | `Invoice`, `InvoiceItem`, `Payment`, `PaymentAllocation` |
| B2B Sales & Fulfillment | `SalesController`, `QuotationService`, `DeliveryService` | `/sales`, `/sales/deliveries` | `Quotation`, `SalesOrder`, `DeliveryOrder`, `DeliveryOrderItem`, `SalesReturn` |
| Purchasing & AP | `PurchasingService` | `/purchasing` | `PurchaseOrder`, `GoodsReceipt`, `PurchaseReturn` |
| Inventory & FIFO | `InventoryService`, `fifo.engine.ts` | `/inventory` | `Warehouse`, `Product`, `WarehouseStock`, `StockMovement`, `FifoLayer` |
| POS & Workforce | `PosService`, `PosFoundationService`, `PosWorkforceService`, `PosContextResolver` | `/pos` | `PosShift`, `PosOutlet`, `PosTerminal`, `PosSetting`, `PosPaymentMapping` |
| Production & Costing | `ProductionService` | `/production` | `Bom`, `ManufacturingOrder`, `WorkOrder` |
| HR & Payroll | `HrService` | `/hr` | `Employee`, `PayrollRun`, `PayrollItem`, `EmployeeExpense` |
| Analytics & Reports | `AnalyticsService`, `FinancialReportService` | `/analytics`, `/reports` | Derived strictly from GL, CashAccount, FIFO, and Invoice ledgers |

## Single Authoritative Controller Invariant
Never mount two NestJS `@Controller(...)` classes on the same route prefix (e.g., never register both `InvoicesController` and `InvoiceController` on `@Controller('finance/invoices')`, nor duplicate `/sales/deliveries` inside `SalesController`). NestJS dispatches only the first registered matching handler, silently bypassing business logic in the shadowed controller.
