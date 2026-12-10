# Financial Transactions, Cash/Bank & Payments

## CashAccount <-> GL ChartOfAccount Parity
1. Every `CashAccount` SHOULD reference an active `ChartOfAccount` (`chart_of_account_id`).
2. `GlService.createJournalEntryWithinTx` and `GlService.reverseJournal` automatically increment/decrement `CashAccount.current_balance` whenever a `JournalEntryItem` hits that cash account's `chart_of_account_id`.
3. **Zero Double-Counting Rule**: Services posting through `GlService` (including `AccountingListener` for `payment.processed`, `sales.completed`, `FinanceService.createCashIn`, `FinanceService.createCashOut`, `FinanceService.transferCash`, and `PosService.processRefund`) MUST NOT manually also `increment`/`decrement` `CashAccount.current_balance` when the GL journal already posts to `cashAccount.chart_of_account_id`.
4. Only update `CashAccount.current_balance` manually if `chart_of_account_id` is absent or identical between source and destination accounts.

## Payment & Allocation Safety
- Reject payments `<= 0` and reject allocations exceeding `Invoice.remaining_amount` or `SalesOrder` outstanding total.
- Acquire PostgreSQL row locks (`SELECT 1 ... FOR UPDATE` in sorted UUID order) inside `prisma.$transaction` on target `Invoice` and `SalesOrder` rows before reading/updating balances.
- Enforce conditional update `WHERE id = ... AND remaining_amount >= alloc.amount` to prevent double-payment races.
- Block allocating payments to `DRAFT`, `CANCELLED`, or `VOID` invoices.
- Always propagate `userId` so `FinanceTransaction.created_by` and `JournalEntry.created_by` store a valid user UUID.
