# Tatalora POS — Blockers

1. **PostgreSQL `P1001` in Local Dev Environment**:
   - `npx prisma migrate status` fails with `P1001: Can't reach database server at aws-0-ap-northeast-1.pooler.supabase.com:5432`.
   - Impact: Live PostgreSQL migration verification and concurrency integration tests are `BLOCKED` locally (unit tests with mocked Prisma pass).
2. **Accounting Durable Outbox (Phase 5)**:
   - `EventEmitter2.emitAsync` runs inside `prisma.$transaction`; durable outbox/dead-letter recovery is deferred to Phase 5.
