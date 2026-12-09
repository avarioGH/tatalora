---
trigger: model_decision
description: Route Tatalora POS tasks to the tatalora-pos skill.
---

# Tatalora POS Routing Rule

Whenever a task involves Tatalora POS, cashier operations, checkout, payments, outlets, terminals, workforce, PIC, scheduling, shifts, cash management, receipts, refunds, POS inventory, POS settings, or POS reporting:

1. Consult the installed `tatalora-pos` skill (`.agents/skills/tatalora-pos/SKILL.md`) before planning or implementing changes.
2. Load only the relevant supporting references for the task.
3. Preserve existing Tatalora architecture and integrations.
4. Never bypass financial integrity, inventory integrity, authorization, tenant isolation, or acceptance requirements.
