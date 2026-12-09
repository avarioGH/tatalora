# POS Production Readiness Checklist

- [ ] Zero P0 security, financial, or data-integrity findings
- [ ] DTO validation (`class-validator`) on all POS endpoints
- [ ] Concurrency tests pass (last-unit stock, duplicate checkout)
- [ ] Payment webhook signature verification & idempotency tested
- [ ] Shift open/close + X/Z-report reconcile with `JournalEntry`
- [ ] Receipt printing fallback verified (printer failure != duplicate sale)
- [ ] Responsive layout verified on Desktop, Tablet, Mobile
