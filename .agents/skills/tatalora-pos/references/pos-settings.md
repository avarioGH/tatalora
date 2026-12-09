# POS Settings Hierarchy

## 1. Inheritance & Precedence
`Organization (Company)` -> `Business Profile` -> `Outlet` -> `Terminal` -> `Authorized User Preference`.
Lower levels inherit from higher levels unless explicitly overridden with permission.

## 2. Categories & Immutability
- Categories: General, Checkout, Pricing & Tax, Workforce, Cash Management, Payment, Receipt, Hardware, Offline, Security.
- Critical settings (tax mode, rounding, receipt numbering) must be versioned/snapshotted so changes never retroactively alter historical transactions.
