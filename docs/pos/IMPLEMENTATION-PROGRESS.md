# Tatalora POS — Implementation Progress Matrix

Last verified: 2026-12-05 (Phase 2.5 Batch C)

| Phase | Feature | Frontend Route | Backend Endpoint | Status | Verification | Missing / Next Action |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 0 | Checkout Validation & Server Pricing | `/pos/new-transaction` | `POST /pos/checkout` | BACKEND IMPLEMENTED | Unit tested (`pos.service.spec.ts`) | Live DB concurrency test blocked (P1001) |
| 0 | `PosShift` Decimal Precision | `/pos/shift` | `POST /pos/shift/open`, `/close` | BACKEND IMPLEMENTED | Schema validated (`prisma validate`) | SQL `ALTER TABLE` pending live DB |
| 0 | `CashAccount` Mapping & `SequenceService` | `/pos/new-transaction` | `POST /pos/checkout` | BACKEND IMPLEMENTED | Unit tested | Live DB test blocked |
| 1 | POS Overview | `/pos` | `GET /pos/overview` | INTEGRATED | TypeScript + unit tested | Live runtime browser check pending |
| 1 | B1 Outlet Management | `/pos/outlets` | `GET/POST/PATCH /pos/outlets` | INTEGRATED | Unit tested (`pos-foundation.service.spec.ts`) | Live DB/browser check blocked (P1001) |
| 1 | B2 Terminal Management | `/pos/terminals` | `GET/POST/PATCH /pos/terminals` | INTEGRATED | Unit tested | Live DB/browser check blocked (P1001) |
| 1 | B3 Employee Outlet Access | `/pos/employees` | `GET/POST /pos/outlets/:id/employees` | INTEGRATED | Schema + controller + UI | Live DB/browser check blocked (P1001) |
| 1 | B4 Payment Configuration | `/pos/payment-config` | `GET/POST /pos/payment-mappings` | INTEGRATED | Schema + controller + UI | Live DB/browser check blocked (P1001) |
| 1 | B5 POS Settings Inheritance | `/pos/settings` | `GET/POST /pos/settings` | INTEGRATED | Unit tested + UI | Live DB/browser check blocked (P1001) |
| 1 | B6 POS Onboarding | `/pos/onboarding` | Uses Phase 1 endpoints | INTEGRATED | UI wired to real endpoints | Live DB/browser check blocked (P1001) |
| 2 | C1 PIC Management | `/pos/pic` | `GET/POST /pos/pic`, `PATCH /pos/pic/:id/cancel` | INTEGRATED | Unit tested (`pos-workforce.service.spec.ts`) | Live DB/browser check blocked (P1001) |
| 2 | C2 Shift Templates | `/pos/shift-templates` | `GET/POST /pos/shift-templates` | INTEGRATED | Controller + UI | Live DB/browser check blocked (P1001) |
| 2 | C3 Work Scheduling | `/pos/work-schedule` | `GET/POST /pos/schedules`, `.../publish` | INTEGRATED | Unit tested + UI | Live DB/browser check blocked (P1001) |
| 2 | C4 Attendance Management | `/pos/attendance` | `GET /pos/attendance`, `POST .../clock-in`, `/clock-out` | INTEGRATED | Unit tested + UI | Live DB/browser check blocked (P1001) |
| 2 | C5 Handover & Approvals | *(pending Batch D)* | `POST /pos/handovers`, `GET/POST /pos/approvals` | BACKEND IMPLEMENTED | Unit tested | Build Batch D Handover/Approval UI |

## Current Blockers
- **Live PostgreSQL Unreachable**: `npx prisma migrate status` failed with `P1001: Can't reach database server at aws-0-ap-northeast-1.pooler.supabase.com:5432`.
