# TATALORA — ACCEPTANCE MATRIX

| Scenario / Gate | Acceptance Criterion | Verification Method | Result |
| --- | --- | --- | --- |
| Scenario A (Purchase + GRN + Vendor Bill) | `WarehouseStock = 100`, FIFO = Rp5,000,000, AP = Rp5,000,000, GL `1-10200` = Rp5,000,000, `2-20100` = Rp5,000,000 | `erp-golden-scenario.spec.ts` | **PASS** |
| Scenario B (Partial AP Payment Rp2,000,000) | Cash = Rp8,000,000, Bill `PARTIALLY PAID` `remaining = 3,000,000`, GL `2-20100` = Rp3,000,000 | `erp-golden-scenario.spec.ts` | **PASS** |
| Scenario C (POS Cash Sale 10 @ 100k) | Stock = `90`, Cash = Rp9,000,000, Revenue = Rp1,000,000, COGS = Rp500,000 | `erp-golden-scenario.spec.ts` | **PASS** |
| Scenario D (B2B Credit Sale SO -> Validated Delivery -> Posted Invoice) | Stock = `85`, AR Invoice `POSTED` `remaining = 500,000`, GL `1-10100` = Rp500,000, `4-40001` = Rp1,500,000, `5-50000` = Rp750,000 | `erp-golden-scenario.spec.ts` | **PASS** |
| Scenario E (Partial AR Receipt Rp200,000) | Cash = Rp9,200,000, AR `PARTIALLY PAID` `remaining = 300,000`, GL `1-10100` = Rp300,000 | `erp-golden-scenario.spec.ts` | **PASS** |
| Scenario F (POS Return 2 @ 100k `RESTOCK`) | Stock = `87`, Cash = Rp9,000,000, Retur `4-40200` = Rp200,000, Net COGS = Rp650,000, Inventory = Rp4,350,000 | `erp-golden-scenario.spec.ts` | **PASS** |
| Scenario G (P&L, BS, AR/AP Aging, COA Balances, 7-way Reconciliation) | Net Rev = Rp1,300,000, COGS = Rp650,000, Profit = Rp650,000, Assets Rp13,650,000 == L Rp3,000,000 + E Rp10,650,000, `allPassed = true` | `erp-golden-scenario.spec.ts` | **PASS** |
| POS Tax (PBJT 10%) + Service Fee (5%) + Single-Write Cash | `total = 115,000`, Revenue = Rp105,000, PPN/PBJT = Rp10,000, Cash-In/Out updates balance 1x | `erp-golden-scenario.spec.ts` | **PASS** |
| Negative & Tenant Security Guards | Rejects unbalanced JNL, closed period, negative stock, over-delivery, over-payment, over-refund, cross-tenant ops | `erp-golden-scenario.spec.ts` | **PASS** |
| POS Regression Suites | Security, validation, readiness, shift Decimal, workforce, handovers, settings registry | `npx jest pos` (4 suites, 38 tests) | **PASS** |
| Live PostgreSQL Runtime Verification | Real PostgreSQL `prisma migrate status` & SQL constraint tests | Blocked locally (`P1001`) | **BLOCKED (P1001)** |
