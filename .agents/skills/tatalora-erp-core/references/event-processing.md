# Event Processing & Idempotency

- **Synchronous Within-Transaction Execution**: All financial/inventory listeners in `AccountingListener` are registered with `@OnEvent('...', { async: false })` and MUST accept `event.tx` so GL entries commit or roll back atomically with the originating business transaction (`InvoiceService`, `DeliveryService`, `PurchasingService`, `PaymentService`, `PosService`).
- **Deterministic Idempotency Keys**:
  - `AccountingListener.checkIdempotency(tx, companyId, refType, refId)` checks `JournalEntry` for `(company_id, reference_type, reference_id)`.
  - `GlService.createJournalEntryWithinTx` writes `idempotency_key: ${companyId}-${referenceType}-${referenceId}`.
  - Collision-safe `journal_no` includes timestamp + random suffix (`JNL-${Date.now()}-${rand}`) or `SequenceService` so multiple journals in the same millisecond (e.g., POS Revenue + POS COGS) never throw unique constraint errors.
- **Zero Silent Swallowing**: Producers (`DeliveryService.validate`, `PosService.processCheckout`, `PurchasingService.createVendorBill`) must NEVER wrap GL/Valuation `emitAsync` calls inside `tx` in silent `try/catch` blocks that hide accounting failures. Non-critical side effects (e.g. push notifications) happen AFTER the DB transaction commits.
