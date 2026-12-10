# Testing & Golden Scenario Acceptance Standards

Every cross-module ERP change MUST pass the **Golden Business Scenario (Scenarios A–G)** end-to-end with zero arithmetic/GL discrepancies (`difference === 0`):

1. **Scenario A (Purchasing & GRN + Vendor Bill)**: Buy 100 units @ Rp50,000 -> `WarehouseStock = 100`, FIFO = Rp5,000,000, `Persediaan (1-10200) = Rp5,000,000`, `Hutang Usaha (2-20100) = Rp5,000,000`.
2. **Scenario B (Partial AP Payment)**: Pay Rp2,000,000 -> Cash drops by Rp2,000,000, `AP = Rp3,000,000`, Bill status = `PARTIALLY PAID`.
3. **Scenario C (POS Cash Sale)**: Sell 10 units @ Rp100,000 cash -> `WarehouseStock = 90`, FIFO = Rp4,500,000, Cash +Rp1,000,000, Revenue = Rp1,000,000, COGS = Rp500,000.
4. **Scenario D (B2B Credit Sale SO -> Validated Delivery -> Posted AR Invoice)**: Deliver & Invoice 5 units @ Rp100,000 -> `WarehouseStock = 85`, FIFO = Rp4,250,000, `AR = Rp500,000`, Revenue = Rp1,500,000, COGS = Rp750,000.
5. **Scenario E (Partial AR Receipt)**: Collect Rp200,000 -> Cash +Rp200,000, `AR = Rp300,000`, Invoice status = `PARTIALLY PAID`.
6. **Scenario F (POS Return with Restock)**: Return 2 units (`Rp200,000`) -> `WarehouseStock = 87`, FIFO = Rp4,350,000, Cash -Rp200,000, Sales Return = Rp200,000, Net COGS = Rp650,000.
7. **Scenario G (Final Enterprise Reconciliation)**: Net Revenue = Rp1,300,000, COGS = Rp650,000, Gross/Net Profit = Rp650,000, Balance Sheet `Assets (Rp13,650,000) == Liabilities (Rp3,000,000) + Equity (Rp10,650,000)`, Trial Balance balanced, Cash/AR/AP/Inventory subledgers reconcile 1:1 with GL.

Also verify negative cases: unbalanced journals, closed periods, over-delivery, over-payment, over-refund, disallowed negative stock, and cross-tenant isolation.
