# POS Architecture & Entity Boundaries

## 1. Existing Tatalora Stack
- **Backend**: NestJS 11 (`backend/src/pos/`), Prisma 6 (`backend/prisma/schema.prisma`), `@nestjs/event-emitter`.
- **Frontend**: Next.js 16 App Router (`frontend/src/app/pos/`), React 19, Tailwind CSS v4, shadcn/Radix UI.
- **Database**: PostgreSQL via Prisma.

## 2. Authoritative Entities vs. POS-Specific Entities
Reuse existing Tatalora entities:
- `Company` (tenant root)
- `Warehouse` (stock location; map `Outlet` -> `Warehouse` or link `Outlet.warehouse_id`)
- `Product`, `WarehouseStock`, `StockMovement`
- `Customer`
- `SalesOrder`, `SalesOrderItem`
- `Payment`, `PaymentAllocation`
- `FinanceTransaction`, `CashAccount`, `JournalEntry`
- `User`, `AuditLog`

## 3. Strict Entity Boundaries (Never Conflate)
- **POS Session / Terminal Session**: Device/browser connection to a registered `Terminal`.
- **Work Shift (HR)**: Scheduled/actual employee working hours (`hr/shift`).
- **Cashier Shift (`PosShift`)**: Financial & cash-drawer accountability period for a cashier at a terminal/outlet.
- **Cash Drawer Session**: Physical cash-in/cash-out/opening/closing count tied to `PosShift`.
- **Cart / Hold Order**: Mutable pre-checkout state (never creates inventory deduction or accounting entries).
- **Sales Order (`SalesOrder`)**: Immutable completed sale record.
- **Payment (`Payment`)**: Monetary settlement record; one `SalesOrder` may have multiple `Payment` records (split payment).
- **Refund / Return**: Separate linked document/transaction referencing original `SalesOrder`.
- **Receipt**: Printable/digital rendering of a `SalesOrder` + `Payment` snapshot.
