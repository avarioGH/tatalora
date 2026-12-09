# Product, Pricing, Discounts & Promotions

## 1. Catalog & Unit Conversion
- Support standard products, variants, SKUs, multiple barcodes, PLUs, weighted items, services, and bundles.
- Use canonical base unit + explicit `conversion_factor`; never silently convert incompatible dimensions.

## 2. Deterministic Pricing & Promotion Order
1. Base / Outlet / Customer-Group / Tier price.
2. Time-based / Promotional price.
3. Line-item discount (enforce max discount % and manager approval threshold).
4. Order-level discount / Coupon / Bundle promo (respect stacking & exclusion rules).
5. Tax (inclusive/exclusive) + Service Charge + Rounding.
- Prevent negative line/order totals; snapshot all applied rates/discounts on `SalesOrderItem`.
