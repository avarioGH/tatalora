# Tatalora POS — Current Architecture

## Technology Stack
- **Backend**: NestJS 11 (`backend/src/pos/`), Prisma 6 (`backend/prisma/schema.prisma`), PostgreSQL, `@nestjs/event-emitter`.
- **Frontend**: Next.js 16 App Router (`frontend/src/app/pos/`), React 19, Tailwind CSS v4, shadcn/Radix UI.

## Current-State Architecture Diagram

```mermaid
flowchart LR
  UI["Next.js POS UI (/pos/*)"] -->|"JWT + axios"| CTRL["PosController (5 endpoints)"]
  CTRL --> SVC["PosService"]
  SVC -->|"prisma.$transaction"| DB[("PostgreSQL (SalesOrder, Payment, PosShift, AuditLog)")]
  SVC -->|"issueStock (allowNegative: true)"| INV["InventoryService"]
  SVC -->|"emitAsync"| EVT["EventEmitter2 (sales.completed, inventory.valuation)"]
  SVC -->|"sendToOwners"| NOTIF["NotificationService"]
```
