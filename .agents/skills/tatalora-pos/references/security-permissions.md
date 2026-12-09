# Security, RBAC & Audit Logging

- **Server-Side Enforcement**: Enforce `@UseGuards(JwtAuthGuard, PermissionsGuard)` + `@Permissions(...)` on every endpoint. Never rely on hidden UI buttons.
- **Tenant & Outlet Isolation**: Derive `company_id` from JWT; validate user's `outlet_id` / `warehouse_id` access.
- **Approval Thresholds**: Discounts, price overrides, voids, refunds, and cash discrepancies above configured thresholds require supervisor/PIC PIN or token approval.
- **Audit Events**: Log `company_id`, `user_id`, `outlet_id`, `terminal_id`, `action`, `entity`, `entity_id`, `reason`, and `before_data`/`after_data`. Never log passwords, PINs, or card PAN/CVV.
