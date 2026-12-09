# Transaction Lifecycle & State Machines

## 1. Separate Status Dimensions
Never collapse these into one field:
- `sale_status`: `DRAFT` | `HELD` | `COMPLETED` | `VOIDED` | `PARTIALLY_RETURNED` | `RETURNED`
- `payment_status`: `UNPAID` | `PENDING_PROVIDER` | `PARTIALLY_PAID` | `PAID` | `REFUNDED` | `PARTIALLY_REFUNDED`
- `fulfillment_status`: `PENDING` | `PREPARING` | `READY` | `FULFILLED` | `CANCELLED`

## 2. Checkout Invariants
1. **Idempotency**: Require `idempotency_key` (UUID v4) from client; reject duplicates with `409 Conflict` or return cached result.
2. **Server-Side Calculation**: Fetch `Product` prices, tax rules, and active promotions from DB. Recompute `subtotal`, `discount_total`, `tax_total`, `service_charge`, `rounding`, and `total_amount` server-side.
3. **Shift Binding**: Require an active `OPEN` `PosShift` for the cashier/terminal (unless explicitly disabled by outlet policy). Link `SalesOrder.pos_shift_id`.
4. **Atomic Local Mutation**: Execute `SalesOrder`, `SalesOrderItem`, `InventoryService.issueStock`, `Payment`, `AuditLog`, and domain event emission inside `prisma.$transaction`.
5. **Immutability**: Once `sale_status === 'COMPLETED'`, disallow `PUT/PATCH` on items or totals.
