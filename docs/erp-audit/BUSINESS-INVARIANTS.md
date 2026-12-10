# TATALORA — ENTERPRISE BUSINESS INVARIANTS

1. **Journal Double-Entry Balance**: Every posted `JournalEntry` satisfies `abs(sum(debit) - sum(credit)) <= 0.01`; unbalanced or <=0 entries throw inside `$transaction`.
2. **Valid Actor UUID Constraint**: Every `JournalEntry.created_by` and `FinanceTransaction.created_by` resolves to a valid existing `User.id` (`@db.Uuid`), never `'000000000000000000000000'`.
3. **Accounting Period Guard**: Posting to `CLOSED` or `LOCKED` `AccountingPeriod` throws `ACCOUNTING_PERIOD_CLOSED` / `ACCOUNTING_PERIOD_LOCKED`.
4. **Trial Balance Parity**: Across all `Posted` and `Reversed` journals for a tenant, `totalDebit == totalCredit`.
5. **Accounting Equation Parity**: `Total Assets (1-*) == Total Liabilities (2-*) + Base Equity (3-*) + Current Year Earnings (4-*..9-*)` (`difference <= 0.01`).
6. **Single-Write Cash & GL Parity**: Every mapped `CashAccount.current_balance` equals the net GL balance of its linked `ChartOfAccount` (`chart_of_account_id`).
7. **AR Subledger Parity**: Sum of `Invoice.remaining_amount` (`type IN ('AR','SALES_INVOICE')`, `status IN ('POSTED','PARTIALLY PAID')`) equals GL balance of `1-10100 Piutang Usaha (AR)`.
8. **AP Subledger Parity**: Sum of `Invoice.remaining_amount` (`type IN ('AP','VENDOR_BILL')`, `status IN ('POSTED','PARTIALLY PAID')`) equals GL balance of `2-20100 Hutang Usaha (AP)`.
9. **Inventory Quantity & FIFO Valuation Parity**: `sum(WarehouseStock.current_stock) == sum(InventoryCostLayer.remaining_quantity)` and `sum(remaining_quantity * unit_cost) == GL Persediaan Barang (1-10200)`.
10. **Strict Over-Execution & Negative-Stock Guards**: Cannot deliver > remaining SO qty, invoice > billable qty, pay > `remaining_amount`, refund > cumulative sold qty/amount, or sell below zero stock when `allow_negative_stock` is `false`.
11. **Multi-Tenant Isolation**: All reads and writes scope strictly by authenticated `company_id`.
