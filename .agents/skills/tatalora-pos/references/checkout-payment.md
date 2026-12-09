# Checkout & Payment Processing

## 1. Supported Payment Methods
- **Cash**: Immediate capture; compute `change_due = tendered - applied_amount`.
- **QRIS / E-Wallet / Card (Provider-Verified)**: Must use server-side webhook or polling verification. Never mark `PAID` merely because a QR code was displayed.
- **Bank Transfer / Manual EDC**: Recorded as `PENDING` or `PAID` with mandatory `reference_no` and `cash_account_id` mapping.
- **Split Payment**: Multiple `Payment` rows allocated to one `SalesOrder` via `PaymentAllocation`.
- **Store Credit / Customer Credit (AR)**: Validate available credit limit / balance before capture.

## 2. Cash Account Mapping
- Never default to `cashAccount.findFirst()`.
- Map each `paymentMethod` + `outletId` to a configured `CashAccount` (e.g., Cash Drawer -> Petty/Cash Account, QRIS/EDC -> Bank Clearing Account).

## 3. External Payment Recovery
- Create `SalesOrder` in `PENDING_PROVIDER` state before calling external gateway.
- Handle duplicate webhooks idempotently using `provider_transaction_id`.
- If payment succeeds at provider but local completion fails, queue reconciliation/retry—never silently drop.
