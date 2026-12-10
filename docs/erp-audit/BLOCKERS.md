# TATALORA — KNOWN BLOCKERS & LIMITATIONS

1. **BLOCKED (Local Workstation -> Supabase Pooler `P1001`)**:
   - Running Prisma commands against the remote Supabase pooler from the local workstation previously hit `P1001` (`Can't reach database server`).
   - Impact: Live PostgreSQL integration tests, `prisma migrate status`, and backfill verification against existing production/staging rows (e.g. legacy unposted `Invoice` or unmapped `CashAccount` records) could not run locally.
   - Mitigation in Code: `InvoiceService.postWithinTx` includes idempotent GL backfill if `POST` is called on a legacy `POSTED` invoice without a journal; `GlService.getAccountsWithBalances` auto-bootstraps missing standard COA for legacy empty companies; `FinanceService.createCashIn`/`createCashOut` & `AccountingListener` auto-link missing `CashAccount.chart_of_account_id`.

2. **OPEN (Pre-existing Legacy Test Suite `sales-phase-b1.spec.ts`)**:
   - `backend/src/crm/quotation/sales-phase-b1.spec.ts` fails in `Test.createTestingModule` with `Nest can't resolve dependencies of the SalesOrderService (..., AuditService at index [3])` due to `AuditService` having been injected into `SalesOrderService` in an earlier commit before this audit without updating that spec's mock providers.

3. **Unexercised Optional Paths in Runtime Harness**:
   - Manufacturing (`MO` consumption/output) and HR (`Payroll` / `EmployeeExpense`) and Fixed Assets (`AssetService`) were audited statically and updated in `AccountingListener` with valid `userId` & PSAK COA codes, but did not yet have dedicated golden-flow tests added to `erp-golden-scenario.spec.ts`.

4. **Deployment Gate**:
   - Per authorization boundaries, changes remain local until the user explicitly requests `git push` and VPS deployment.
