# Production & Costing (BOM / WIP / COGS)

- **Bill of Materials (`Bom`, `BomItem`)**: Defines canonical raw materials and quantities per finished good unit.
- **Manufacturing Order (`ManufacturingOrder`)**:
  - **Material Consumption**: Issues raw materials via `InventoryService.issueStock` (`referenceType: 'PRODUCTION_CONSUMPTION'`) and emits `inventory.valuation (MANUFACTURING_CONSUMPTION)` -> `Dr WIP (1-10202) / Cr Persediaan Barang (1-10200)`.
  - **Finished Goods Output**: Receives finished units via `InventoryService.receiveStock` (`referenceType: 'PRODUCTION_OUTPUT'`) at actual/standard unit cost and emits `inventory.valuation (MANUFACTURING_PRODUCTION)` -> `Dr Persediaan Barang (1-10200) / Cr WIP (1-10202)`.
- Work-In-Process (`1-10202`) must zero out upon completion of a manufacturing order unless work remains partially processed.
