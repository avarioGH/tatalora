# Store, Outlet & Terminal Management

## 1. Outlet Hierarchy
- `Company` -> `Outlet` (linked to `Warehouse` for stock) -> `Terminal` (register/device).
- Outlet defines: code, timezone, operating hours, default price list, tax config, enabled payment methods, and receipt template.

## 2. Terminal Management
- Each terminal has a unique code, device authorization token, assigned cash drawer policy, and `last_sync_at`.
- Employees must be explicitly authorized for an outlet/terminal.
- Historical `SalesOrder` and `PosShift` records must preserve `outlet_id` and `terminal_id`.
