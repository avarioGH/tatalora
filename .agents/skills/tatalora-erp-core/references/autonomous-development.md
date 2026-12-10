# Autonomous Development & Definition of Done Protocol

A feature or bugfix in Tatalora ERP is **COMPLETE** only when ALL gates pass:
1. **Single Authoritative Path**: No duplicate competing controllers or forked services.
2. **Backend Integrity**: Validation DTOs/checks, tenant scoping (`company_id`), row locks/conditional updates, valid user UUID resolution, atomic `$transaction` GL/inventory sync.
3. **Frontend Integration**: Real API data (no hardcoded zeros/mocks), loading/empty/error states, clear action buttons matching actual backend state transitions.
4. **Reconciliation Check**: Trial Balance, P&L, Balance Sheet, CashAccount, AR/AP, and WarehouseStock/FIFO invariants remain intact.
5. **Automated Tests & Builds**: `npx prisma validate`, `npx jest` passing all existing + new regression tests, `backend` `npm run build` exit 0, `frontend` `npm run build` exit 0.
6. **Honest Reporting**: Record live DB blockers (`P1001`) candidly; never claim runtime DB execution if Postgres was unreachable; cite exact modified files and test outputs.
