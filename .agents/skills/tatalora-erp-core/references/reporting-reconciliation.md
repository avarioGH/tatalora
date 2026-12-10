# Reporting & Reconciliation Standards

All management dashboards and statutory financial statements MUST derive from posted authoritative records—never hardcoded placeholders:

1. **Chart of Accounts (`/gl/accounts` -> `/finance/accounting`)**: Aggregated from `JournalEntryItem` where `JournalEntry.status IN ('Posted', 'Reversed')` respecting each `AccountType.normal_balance` and rolling child balances up to header accounts.
2. **Trial Balance (`/gl/trial-balance`)**: Sum of all debits MUST equal sum of all credits (`difference < 0.01`).
3. **Profit & Loss (`/finance/pnl` / `/reports`)**: `Net Revenue = Gross Revenue (4-*) - Contra Revenue (4-40100, 4-40200)`; `Gross Profit = Net Revenue - COGS (5-*)`; `Net Profit = Gross Profit - Operating Expenses (6-*) + Other Income (7-*) - Other Expenses (8-*, 9-*)`.
4. **Balance Sheet (`/finance/balance-sheet`)**: Classifies `1-*` Assets, `2-*` Liabilities, `3-*` Equity, PLUS computed `Laba (Rugi) Tahun Berjalan` from `4-*..9-*` so `Assets == Liabilities + Equity`.
5. **AR & AP Aging (`/gl/ar-aging`, `/gl/ap-aging`)**: Must sum `Invoice.remaining_amount` for `POSTED`/`PARTIALLY PAID` invoices and reconcile to GL `1-10100` (AR) and `2-20100` (AP).
6. **Dashboard KPIs (`AnalyticsService.getDashboardKPIs`)**:
   - `cashPosition`: Sum of active `CashAccount.current_balance`.
   - `inventoryValue`: Active `FifoLayer` remaining value (fallback to `WarehouseStock * purchase_price` when no layers exist).
   - `currentRevenue` / `netProfit`: Authoritative monthly Sales + GL P&L metrics.
   - `lowStock`: Computed from `WarehouseStock` thresholds, never hardcoded `[]`.
7. **Automated Reconciliation (`ReconciliationService.runFullReconciliation`)**: Checks Trial Balance, Accounting Equation, Cash Subledger vs GL, AR Subledger vs GL, AP Subledger vs GL, and Inventory FIFO vs GL with `difference === 0`.
