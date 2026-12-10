# Database Safety & Migrations

- **Prisma Schema Authority**: `backend/prisma/schema.prisma` targets PostgreSQL with `@db.Uuid` primary/foreign keys across `Company`, `User`, `JournalEntry`, `Invoice`, `SalesOrder`, `Warehouse`, and `Product`.
- **Non-Destructive Rule**: Prefer code-level fixes compatible with the existing production schema when columns already exist. When schema evolution is needed, create a tracked non-destructive migration (`npx prisma migrate dev --create-only`), inspect SQL before applying, and never run `migrate reset` or force push against production.
- **UUID FK Rule**: Never pass 24-character hex strings (e.g., `'000000000000000000000000'`) or unverified placeholder UUIDs (`'00000000-0000-0000-0000-000000000001'`) into `@db.Uuid` FK columns referencing `User(id)`. Resolve a real company `User.id`.
- **Monetary Precision**: Use `Prisma.Decimal` on new monetary columns (`PosShift`, etc.) and round JavaScript float results to 2 decimal places (`Math.round(val * 100) / 100`) with `0.01` balance tolerances.
- **Live DB Blockers**: If remote/local Postgres is unreachable (`P1001`), run `npx prisma validate`, `npx prisma generate`, and stateful unit/service tests, and document live-DB verification explicitly as `BLOCKED`.
