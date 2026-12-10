# TATALORA — NEXT TASK

## Immediate Recommended Next Steps (Upon User Authorization)

1. **Deploy / Verify Against Active PostgreSQL (`tatalora_db` on VPS or authorized DB)**:
   - Push verified local changes to GitHub & rebuild/restart VPS containers (`backend` & `frontend`).
   - Run a post-deploy smoke test & call `GET /gl/reconciliation` on the target tenant to check whether any pre-existing historical rows from before this fix need one-time backfill (e.g., previously saved `POSTED` invoices from `InvoicesController` without `JournalEntry` rows, or `DONE` deliveries whose `inventory.valuation` failed earlier on `000000000000000000000000`).
2. **Optional Legacy Data Heal Script (Read-Only Dry-Run First)**:
   - Write an idempotent CLI/endpoint repair utility to scan `Invoice (status='POSTED')` and `DeliveryOrder (status='DONE')` lacking `JournalEntry` records and backfill missing GL entries once inside a tenant-scoped transaction.
3. **Update Pre-existing `sales-phase-b1.spec.ts`**:
   - Add `{ provide: AuditService, useValue: { log: jest.fn().mockResolvedValue(null) } }` so all legacy sales specs also pass.
