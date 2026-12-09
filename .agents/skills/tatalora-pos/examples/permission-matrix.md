# POS Permission Matrix (Reference)

| Permission | Cashier | PIC / Supervisor | Store Manager | Owner / Admin |
| :--- | :---: | :---: | :---: | :---: |
| `pos.view` / `pos.create` | Yes | Yes | Yes | Yes |
| `pos.shift.open` / `close` | Yes | Yes | Yes | Yes |
| `pos.discount.override` | Threshold | Yes | Yes | Yes |
| `pos.void` / `pos.refund` | No (Approval) | Yes | Yes | Yes |
| `pos.cash_drawer.in_out` | No (Approval) | Yes | Yes | Yes |
| `pos.settings.manage` | No | No | Outlet | Full |
