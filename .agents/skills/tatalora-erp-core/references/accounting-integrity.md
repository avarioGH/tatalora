# Accounting Integrity & PSAK Chart of Accounts

## Standard PSAK Account Mapping (`CoaService.ensureStandardAccounts`)

All automated postings and manual journals resolve accounts consistently against PSAK codes:

| Account Role | Primary Code | Fallback Codes | Account Name | Normal Balance |
| --- | --- | --- | --- | --- |
| Kas Kecil / Utama | `1-10001` | `1-1001`, `1000` | `Kas Kecil (Petty Cash)` | `Debit` |
| Rekening Bank | `1-10002` | `1-1002`, `1001` | `Rekening Bank BCA` | `Debit` |
| Piutang Usaha (AR) | `1-10100` | `1-1200`, `1200` | `Piutang Usaha (AR)` | `Debit` |
| Persediaan Barang | `1-10200` | `1-1300`, `1300` | `Persediaan Barang` | `Debit` |
| Barang Dalam Proses (WIP) | `1-10202` | `1-1400`, `1400` | `Persediaan Barang Dalam Proses (WIP)` | `Debit` |
| PPN Masukan | `1-10500` | `1-10300` | `PPN Masukan` | `Debit` |
| Hutang Usaha (AP) | `2-20100` | `2-1100`, `2100` | `Hutang Usaha (AP)` | `Credit` |
| Uang Muka Penjualan | `2-20400` | `2-1200`, `2105` | `Uang Muka Penjualan` | `Credit` |
| PPN Keluaran / PBJT | `2-20500` | `2-20200` | `PPN Keluaran` | `Credit` |
| Hutang Gaji & Upah | `2-20300` | `2-1300`, `2300` | `Hutang Gaji & Upah` | `Credit` |
| Modal Disetor | `3-30001` | `3-1000` | `Modal Disetor` | `Credit` |
| Pendapatan Penjualan | `4-40001` | `4-40000`, `4-1000`, `4-1001`, `4000` | `Pendapatan Penjualan Produk` | `Credit` |
| Retur Penjualan | `4-40200` | `4-1100`, `4100` | `Retur Penjualan` | `Debit` |
| HPP / COGS | `5-50000` | `5-50001`, `5-1000`, `5000` | `Beban Pokok Pendapatan` | `Debit` |
| Beban Operasional | `6-60001` | `6-2001`, `6001` | `Beban Gaji & Tunjangan` | `Debit` |
| Pendapatan Lain-Lain | `7-70099` | `8-80001` | `Pendapatan Lain-Lain` | `Credit` |

## Balance Aggregation & Normal Balance Rules

- Only journals with `status IN ('Posted', 'Reversed')` (paired with their offsetting `REV-*` reversal journals) contribute to Trial Balance, General Ledger, COA balances, P&L, and Balance Sheet. `DRAFT` or rejected entries never affect balances.
- For `Debit` normal balance accounts: `balance = sum(debit) - sum(credit)`.
- For `Credit` normal balance accounts: `balance = sum(credit) - sum(debit)`.
- Header COA rows (`is_header = true`) MUST aggregate their own direct balance plus recursive sum of child accounts (`parent_id`), never displaying hardcoded zeros.
- Balance Sheet equity MUST include `Laba (Rugi) Tahun Berjalan` (`sum(credit - debit)` across accounts `4-*`..`9-*`) so `Assets == Liabilities + Equity`.
