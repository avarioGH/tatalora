---
description: Route core Tatalora ERP, accounting, GL, sales, purchasing, inventory, reporting, and integration tasks to the tatalora-erp-core skill.
---

When working on any Tatalora ERP domain (GL, COA, accounting, finance, cash & bank, invoices, payments, B2B sales, deliveries, purchasing, goods receipts, inventory/FIFO, manufacturing/production, HR/payroll, financial reports, dashboard KPIs, or cross-module synchronization):
1. Load `.agents/skills/tatalora-erp-core/SKILL.md` first.
2. Also load `.agents/skills/tatalora-pos/SKILL.md` if the change touches POS checkout, shifts, outlets, terminals, settings, or refunds.
3. Read only the relevant `references/*.md` files for the active task before modifying code.
4. Enforce single-source-of-truth entities, atomic transactional event emission (`tx`), PSAK COA alignment, and end-to-end financial/inventory reconciliation.
