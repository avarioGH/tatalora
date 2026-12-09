# Tatalora POS — Feature Gap Matrix

| Capability | Status | Evidence / Notes |
| :--- | :--- | :--- |
| POS Checkout (Cash/Basic) | PARTIAL | `PosController.checkout` + `PosService.processCheckout` (trusts client prices) |
| Order History | IMPLEMENTED | `PosController.getHistory` + `frontend/src/app/pos/order-history/page.tsx` |
| Shift Open / Close | PARTIAL | `PosController.openShift` / `closeShift` (no expected cash or discrepancy) |
| Cash Drawer (In/Out) | MISSING | UI exists (`cash-drawer/page.tsx`), no backend endpoint |
| Hold / Resume Order | MISSING | UI exists (`hold-order/page.tsx`), no backend endpoint |
| Returns / Refunds / Exchange | MISSING | UI exists (`refund/page.tsx`), no backend endpoint |
| POS Settings Hierarchy | MISSING | UI exists (`settings/page.tsx`), local state only |
| Outlets & Terminals | MISSING | Uses `Warehouse` directly; no `Outlet` or `Terminal` model |
| QRIS / Payment Gateway | MISSING | No provider webhook/verification workflow |
| PIC & POS Scheduling | MISSING | `hr/shift` exists separately; no POS PIC/terminal binding |
| Offline Sync & Hardware | MISSING | Not implemented |
