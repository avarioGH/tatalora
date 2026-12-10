# TATALORA — MODULE INVENTORY

| Module | Backend Entry | Controller Prefix | Key Services | Current Verification |
| --- | --- | --- | --- | --- |
| General Ledger & COA | `backend/src/gl/`, `backend/src/accounting/` | `/gl`, `/accounting/coa` | `GlService`, `CoaService`, `AccountingListener`, `ReconciliationService` | Build + Golden Scenario Jest Verified |
| Finance, Cash & Reports | `backend/src/finance/` | `/finance`, `/finance/period`, `/finance/bank-reconciliation`, `/finance/netting` | `FinanceService`, `PeriodService`, `BankReconciliationService` | Build + Golden Scenario + Cash-In/Out Jest Verified |
| Invoices (AR & AP) | `backend/src/finance/invoice/` | `/finance/invoices` | `InvoiceService` | Build + Golden Scenario Jest Verified |
| Payments & Allocations | `backend/src/finance/payment/` | `/finance/payments` | `PaymentService` | Build + Golden Scenario Jest Verified |
| B2B Sales & Fulfillment | `backend/src/sales/`, `backend/src/crm/` | `/sales`, `/sales/quotations`, `/sales/orders`, `/sales/deliveries` | `DeliveryService`, `SalesOrderService`, `QuotationService` | Build + Golden Scenario Jest Verified |
| Purchasing & AP Bills | `backend/src/purchasing/` | `/purchasing` | `PurchasingService`, `PurchaseReturnService`, `SupplierCreditService` | Build + Golden Scenario Jest Verified |
| Inventory & FIFO | `backend/src/inventory/` | `/inventory` | `InventoryService`, `fifo.engine.ts` | Build + Golden Scenario Jest Verified |
| POS & Workforce | `backend/src/pos/` | `/pos` | `PosService`, `PosFoundationService`, `PosWorkforceService`, `PosContextResolver` | Build + 4 POS Suites (38 tests) + Golden Scenario Verified |
| Auth & Tenant Onboarding | `backend/src/auth/` | `/auth` | `AuthService` (seeds PSAK COA + `KAS-01`/`BANK-01` + POS profile) | Build Verified |
| Analytics & Reports | `backend/src/analytics/`, `backend/src/reports/` | `/analytics`, `/reports` | `AnalyticsService`, `FinancialReportService`, `SequenceService` | Build Verified |
| Manufacturing & HR | `backend/src/manufacturing/`, `backend/src/hr/` | `/manufacturing`, `/hr` | `MoService`, `HrService` (events connected via `AccountingListener`) | Static Code Audit + Build Verified |
