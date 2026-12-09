# Shift & Cash Drawer Management

## 1. Cash Control Lifecycle
1. Authenticate employee & verify outlet/terminal assignment.
2. Open `PosShift` with `starting_cash` (denomination count optional).
3. Record cash sales, cash refunds, and authorized Cash-In / Cash-Out (petty cash, safe drop).
4. Close shift: record `ending_cash` (blind count supported).
5. Compute `expected_cash = starting_cash + cash_sales - cash_refunds + cash_in - cash_out` (never include non-cash sales in expected cash).
6. Compute `discrepancy = ending_cash - expected_cash`; require supervisor/PIC approval if outside tolerance.
7. Generate X-Report (mid-shift) and Z-Report (end-of-shift).

## 2. Immutability
- Closed `PosShift` records cannot be reopened or edited; corrections require an auditable adjustment entry.
