# Authorization & Multi-Tenant Security

- Every protected controller applies `@UseGuards(JwtAuthGuard, PermissionsGuard)`.
- Derive `companyId` strictly from `req.user.company_id || req.user.companyId` and `userId` from `req.user.userId || req.user.id`.
- Every `findFirst`, `findUnique`, `update`, and `delete` MUST constrain `company_id: companyId` (never lookup by raw `:id` alone).
- Enforce RBAC via `@Permissions(...)` matching seeded permission keys or role grants (`Owner`, `Admin`, `Superadmin`, `FULL_ADMIN`).
- Reject cross-tenant resource references (`warehouseId`, `customerId`, `supplierId`, `cashAccountId`, `invoiceId`, `salesOrderId`) before mutating state.
- Recompute totals, taxes, service fees, and discounts server-side from authoritative DB records (`Product`, `PosSetting`, `PurchaseOrderItem`, `SalesOrderItem`).
