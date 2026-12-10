# Frontend Data Integration Standards

- **Zero Fake Display Values**: Never render hardcoded `formatIDR(0)`, placeholder percentages, or empty arrays (`[]`) where real API data is expected (`frontend/src/app/finance/accounting/page.tsx` must render `acc.balance` from `/gl/accounts`).
- **Accurate User Feedback & Error Propagation**:
  - Never append `.catch(console.error)` to critical financial mutations like `POST /finance/invoices/:id/post` (silently reporting "Success!" while GL posting failed).
  - Never display misleading alerts (e.g. claiming stock was deducted when only a `WAITING` Draft Delivery was created—either invoke immediate validation `autoValidate: true` or clearly label "Draft saved, validate to deduct stock").
- **Single API Contract & Cache Invalidation**:
  - Keep frontend response parsing resilient where legacy endpoints return `{ data }` or raw arrays, while standardizing backend endpoints onto one controller per route.
  - Ensure `invalidateCache` in `frontend/src/lib/data-cache.ts` clears affected domain caches after mutations (`sales`, `finance`, `gl`, `inventory`, `purchasing`).
