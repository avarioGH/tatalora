# Workforce, HR & Payroll Accounting

- **Authoritative Employee Identity**: Store HR records in `Employee` linked to `User` (`user_id`), and outlet/terminal operational eligibility in `PosOutletEmployee`.
- **Expense Claims (`expense.posted`)**: Posts `Dr Beban Operasional (6-60001) / Cr Hutang Karyawan (2-20300)` (or direct reimbursement against `CashAccount` when paid immediately).
- **Payroll Accrual (`payroll.posted`)**: Posts `Dr Beban Gaji & Tunjangan (6-60001) / Cr Hutang Gaji & Upah (2-20300)`.
- **Payroll Disbursement (`payroll.paid`)**: Posts `Dr Hutang Gaji & Upah (2-20300) / Cr Kas/Bank` and records `FinanceTransaction`.
- Always pass a valid `User.id` in event payloads so GL journal creation satisfies `JournalEntry.created_by` foreign-key constraints.
