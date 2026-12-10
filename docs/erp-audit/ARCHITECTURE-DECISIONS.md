# TATALORA — ARCHITECTURE DECISIONS

## ADR-001: Share `CoaService` and `ReconciliationService` from `GlModule`
- **Context**: `GlService` needs `CoaService` to bootstrap missing standard accounts when `Daftar Akun` loads, `AuthService` needs `CoaService` on registration, and `AccountingModule` already imports `GlModule`.
- **Decision**: Export `CoaService` and `ReconciliationService` from `GlModule`, and re-export `GlModule` from `AccountingModule` without duplicating the `CoaService` provider.
- **Benefit**: Eliminates circular module dependencies and guarantees one DI singleton.

## ADR-002: Consolidate Duplicate `@Controller('finance/invoices')` and `/sales/deliveries`
- **Context**: `InvoicesController` silently shadowed `InvoiceController` (`InvoiceModule`), skipping `InvoiceService.post()` and GL events; `SalesController` shadowed `DeliveryController` ahead of `CrmModule`.
- **Decision**: Remove `InvoicesController` from `FinanceModule.controllers` and remove `/sales/deliveries` routes from `SalesController`, porting all filter parameters (`type`, `status`, `search`, `customer_id`, `supplier_id`, `limit`, `bulk-import`, `status=PENDING`) onto `InvoiceController` and `DeliveryController`.
- **Benefit**: Single authoritative HTTP entry point per route prefix; every invoice post and delivery validation executes business & GL logic.

## ADR-003: Resolve Actor User UUIDs via `GlService.resolveActorUserId` Instead of `'000000000000000000000000'`
- **Context**: `JournalEntry.created_by` and `FinanceTransaction.created_by` are PostgreSQL `@db.Uuid` FKs referencing `User(id)`. Legacy Mongo-era 24-hex strings caused FK/UUID errors when listeners omitted `userId`.
- **Decision**: Validate candidate UUIDs or fall back to an active company `User.id`, plus propagate `userId` through event payloads.

## ADR-004: Synchronous In-Transaction COGS Valuation & Atomic Delivery Auto-Validation
- **Context**: `DeliveryService.validate` caught and logged `inventory.valuation` errors outside `$transaction`, while `frontend/src/app/sales/deliveries/create/page.tsx` created `WAITING` drafts claiming stock decreased immediately.
- **Decision**: Move `inventory.valuation` emission inside `$transaction` with `tx` (fail fast on accounting errors), support `autoValidate` on creation, and expose separate **Simpan Draf** vs **Buat & Kirim Sekarang (Potong Stok)** UI actions.

## ADR-005: Classify P&L & Balance Sheet by PSAK Code Prefix Before Type Name Substrings
- **Context**: `CoaService` uses `Beban Pokok Pendapatan` for COGS (`5-50000`) and distinct normal balances (`Debit`) on contra accounts (`4-40100`, `4-40200`). Substring matching `'PENDAPATAN'` caused COGS to be summed into Revenue.
- **Decision**: Match `5-*`/COGS before `4-*`/Revenue, guard `!typeName.includes('BEBAN')`, match `AccountType` by `{ company_id, name, normal_balance }` when seeding, and roll `4-*..9-*` net earnings into Balance Sheet Equity (`3-30003 Laba (Rugi) Tahun Berjalan`).
