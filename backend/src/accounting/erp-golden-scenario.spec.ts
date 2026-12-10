import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CoaService } from './coa.service';
import { AccountingListener } from './accounting.listener';
import { GlService } from '../gl/gl.service';
import { ReconciliationService } from '../gl/reconciliation.service';
import { FinanceService } from '../finance/finance.service';
import { InventoryService } from '../inventory/inventory.service';
import { PurchasingService } from '../purchasing/purchasing.service';
import { DeliveryService } from '../crm/delivery/delivery.service';
import { InvoiceService } from '../finance/invoice/invoice.service';
import { PaymentService } from '../finance/payment/payment.service';
import { PosService } from '../pos/pos.service';
import { PosFoundationService } from '../pos/pos-foundation.service';
import { SequenceService } from '../reports/sequence.service';
import { randomUUID } from 'crypto';

/**
 * Stateful in-memory relational Prisma test double implementing real multi-table
 * filtering, nested creates, atomic increment/decrement, groupBy, aggregate,
 * composite unique upserts, and rollback-safe transactions for end-to-end ERP tests.
 */
function createStatefulPrisma() {
  const tables: Record<string, any[]> = {
    company: [],
    user: [],
    warehouse: [],
    customer: [],
    product: [],
    warehouseStock: [],
    stockMovement: [],
    inventoryCostLayer: [],
    costLayerConsumption: [],
    documentSequence: [],
    accountType: [],
    chartOfAccount: [],
    cashAccount: [],
    accountingPeriod: [],
    journalEntry: [],
    journalEntryItem: [],
    journalReversal: [],
    purchaseRequest: [],
    supplierProduct: [],
    purchaseOrder: [],
    purchaseOrderItem: [],
    goodsReceipt: [],
    goodsReceiptItem: [],
    salesOrder: [],
    salesOrderItem: [],
    deliveryOrder: [],
    deliveryOrderItem: [],
    salesReturn: [],
    invoice: [],
    invoiceItem: [],
    payment: [],
    paymentAllocation: [],
    financeCategory: [],
    financeTransaction: [],
    financeTransactionItem: [],
    posSetting: [],
    posShift: [],
    posOutlet: [],
    posTerminal: [],
    posOutletEmployee: [],
    posPaymentMapping: [],
    auditLog: [],
  };

  function matchesWhere(row: any, where: any): boolean {
    if (!where || Object.keys(where).length === 0) return true;
    for (const [key, cond] of Object.entries(where)) {
      if (key === 'AND') {
        if (!(cond as any[]).every((sub) => matchesWhere(row, sub))) return false;
        continue;
      }
      if (key === 'OR') {
        if (!(cond as any[]).some((sub) => matchesWhere(row, sub))) return false;
        continue;
      }
      if (cond === undefined) continue;

      // Composite keys (@@unique)
      if (key === 'company_id_account_code' && typeof cond === 'object') {
        const c = cond as any;
        if (row.company_id !== c.company_id || row.account_code !== c.account_code) return false;
        continue;
      }
      if (key === 'company_id_code' && typeof cond === 'object') {
        const c = cond as any;
        if (row.company_id !== c.company_id || row.code !== c.code) return false;
        continue;
      }
      if (key === 'company_id_type_prefix' && typeof cond === 'object') {
        const c = cond as any;
        if (
          row.company_id !== c.company_id ||
          row.type !== c.type ||
          row.prefix !== c.prefix
        )
          return false;
        continue;
      }
      if (key === 'company_id_warehouse_id_product_id' && typeof cond === 'object') {
        const c = cond as any;
        if (
          row.company_id !== c.company_id ||
          row.warehouse_id !== c.warehouse_id ||
          row.product_id !== c.product_id
        )
          return false;
        continue;
      }

      // Relation filters
      if (key === 'journal_entry' && typeof cond === 'object') {
        const je = tables.journalEntry.find((j) => j.id === row.journal_entry_id);
        if (!je || !matchesWhere(je, cond)) return false;
        continue;
      }
      if (key === 'sales_order' && typeof cond === 'object') {
        const so = tables.salesOrder.find((s) => s.id === row.sales_order_id);
        if (!so || !matchesWhere(so, cond)) return false;
        continue;
      }

      const val = row[key];
      if (cond === null) {
        if (val !== null && val !== undefined) return false;
        continue;
      }
      if (typeof cond === 'object' && !(cond instanceof Date)) {
        const c = cond as any;
        if ('in' in c) {
          if (!c.in.includes(val)) return false;
        }
        if ('notIn' in c) {
          if (c.notIn.includes(val)) return false;
        }
        if ('not' in c) {
          if (c.not === null ? val === null || val === undefined : val === c.not) return false;
        }
        if ('gt' in c) {
          if (!(Number(val) > Number(c.gt))) return false;
        }
        if ('gte' in c) {
          const cmp = c.gte instanceof Date ? new Date(val).getTime() >= c.gte.getTime() : Number(val) >= Number(c.gte);
          if (!cmp) return false;
        }
        if ('lte' in c) {
          const cmp = c.lte instanceof Date ? new Date(val).getTime() <= c.lte.getTime() : Number(val) <= Number(c.lte);
          if (!cmp) return false;
        }
        if ('lt' in c) {
          const cmp = c.lt instanceof Date ? new Date(val).getTime() < c.lt.getTime() : Number(val) < Number(c.lt);
          if (!cmp) return false;
        }
        if ('contains' in c) {
          const needle = String(c.contains).toLowerCase();
          if (!String(val || '').toLowerCase().includes(needle)) return false;
        }
        continue;
      }

      if (val !== cond) return false;
    }
    return true;
  }

  function hydrate(tableName: string, row: any, include?: any): any {
    if (!row) return null;
    const copy: any = { ...row };
    if (!include) return copy;

    if (tableName === 'chartOfAccount') {
      if (include.account_type) {
        copy.account_type = tables.accountType.find((t) => t.id === row.account_type_id) || null;
      }
      if (include.parent) {
        copy.parent = row.parent_id
          ? tables.chartOfAccount.find((p) => p.id === row.parent_id) || null
          : null;
      }
    }
    if (tableName === 'cashAccount' && include.chart_of_account) {
      const caInclude = typeof include.chart_of_account === 'object' ? include.chart_of_account.include : undefined;
      const coa = tables.chartOfAccount.find((c) => c.id === row.chart_of_account_id) || null;
      copy.chart_of_account = coa ? hydrate('chartOfAccount', coa, caInclude) : null;
    }
    if (tableName === 'journalEntry' && include.items) {
      copy.items = tables.journalEntryItem.filter((i) => i.journal_entry_id === row.id);
    }
    if (tableName === 'journalEntryItem') {
      if (include.account) {
        const acc = tables.chartOfAccount.find((a) => a.id === row.account_id) || null;
        copy.account = acc
          ? hydrate('chartOfAccount', acc, typeof include.account === 'object' ? include.account.include : undefined)
          : null;
      }
      if (include.journal_entry) {
        copy.journal_entry = tables.journalEntry.find((j) => j.id === row.journal_entry_id) || null;
      }
    }
    if (tableName === 'warehouseStock' && include.product) {
      copy.product = tables.product.find((p) => p.id === row.product_id) || null;
    }
    if (tableName === 'purchaseOrder') {
      if (include.items) copy.items = tables.purchaseOrderItem.filter((i) => i.purchase_order_id === row.id);
      if (include.supplier) copy.supplier = tables.customer.find((c) => c.id === row.supplier_id) || null;
    }
    if (tableName === 'salesOrder') {
      if (include.items) copy.items = tables.salesOrderItem.filter((i) => i.sales_order_id === row.id);
      if (include.customer) copy.customer = tables.customer.find((c) => c.id === row.customer_id) || null;
      if (include.deliveries) {
        let dels = tables.deliveryOrder.filter((d) => d.sales_order_id === row.id);
        if (typeof include.deliveries === 'object' && include.deliveries.where) {
          dels = dels.filter((d) => matchesWhere(d, include.deliveries.where));
        }
        copy.deliveries = dels.map((d) =>
          hydrate('deliveryOrder', d, typeof include.deliveries === 'object' ? include.deliveries.include : undefined),
        );
      }
      if (include.invoices) {
        let invs = tables.invoice.filter((i) => i.sales_order_id === row.id);
        if (typeof include.invoices === 'object' && include.invoices.where) {
          invs = invs.filter((i) => matchesWhere(i, include.invoices.where));
        }
        copy.invoices = invs.map((i) =>
          hydrate('invoice', i, typeof include.invoices === 'object' ? include.invoices.include : undefined),
        );
      }
    }
    if (tableName === 'deliveryOrder') {
      if (include.items) copy.items = tables.deliveryOrderItem.filter((i) => i.delivery_order_id === row.id);
      if (include.sales_order) {
        const so = tables.salesOrder.find((s) => s.id === row.sales_order_id) || null;
        copy.sales_order = so
          ? hydrate('salesOrder', so, typeof include.sales_order === 'object' ? include.sales_order.include : undefined)
          : null;
      }
    }
    if (tableName === 'invoice') {
      if (include.items) copy.items = tables.invoiceItem.filter((i) => i.invoice_id === row.id);
      if (include.customer) copy.customer = tables.customer.find((c) => c.id === row.customer_id) || null;
      if (include.supplier) copy.supplier = tables.customer.find((c) => c.id === row.supplier_id) || null;
      if (include.purchase_order) copy.purchase_order = tables.purchaseOrder.find((p) => p.id === row.purchase_order_id) || null;
      if (include.PaymentAllocation) copy.PaymentAllocation = tables.paymentAllocation.filter((a) => a.invoice_id === row.id);
      if (include.payments) copy.payments = tables.payment.filter((p) => p.invoice_id === row.id);
    }
    return copy;
  }

  function applyUpdateData(row: any, data: any) {
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === 'object' && !(v instanceof Date)) {
        if ('increment' in (v as any)) {
          row[k] = Number(row[k] || 0) + Number((v as any).increment);
          continue;
        }
        if ('decrement' in (v as any)) {
          row[k] = Number(row[k] || 0) - Number((v as any).decrement);
          continue;
        }
      }
      if (v !== undefined) {
        row[k] = v;
      }
    }
    row.updated_at = new Date();
  }

  function insertRow(tableName: string, data: any) {
    const cleanData: any = { ...data };
    const nested: Record<string, any[]> = {};
    for (const [k, v] of Object.entries(cleanData)) {
      if (v && typeof v === 'object' && 'create' in (v as any) && Array.isArray((v as any).create)) {
        nested[k] = (v as any).create;
        delete cleanData[k];
      }
    }

    const schemaDefaults: Record<string, Record<string, any>> = {
      purchaseOrderItem: { received_qty: 0, billed_qty: 0, tax: 0, discount: 0 },
      invoiceItem: { discount: 0, tax: 0 },
      invoice: { paid_amount: 0, discount_percent: 0, discount_amount: 0, currency: 'IDR' },
      salesOrder: { discount_percent: 0, discount_amount: 0, tax: 0, subtotal: 0, currency: 'IDR' },
      cashAccount: { opening_balance: 0, current_balance: 0, currency: 'IDR', status: true },
      chartOfAccount: { currency: 'IDR', allow_manual_entry: true, is_header: false, status: true },
      posSetting: { outlet_id: null, terminal_id: null },
    };

    const row = {
      id: cleanData.id || randomUUID(),
      created_at: cleanData.created_at || new Date(),
      updated_at: new Date(),
      deleted_at: cleanData.deleted_at ?? null,
      ...(schemaDefaults[tableName] || {}),
      ...cleanData,
    };

    // Uniqueness checks matching PostgreSQL constraints
    if (tableName === 'journalEntry' && row.idempotency_key) {
      if (tables.journalEntry.some((j) => j.idempotency_key === row.idempotency_key)) {
        throw new Error(`Unique constraint failed on JournalEntry.idempotency_key: ${row.idempotency_key}`);
      }
    }
    if (tableName === 'chartOfAccount') {
      if (tables.chartOfAccount.some((c) => c.company_id === row.company_id && c.account_code === row.account_code)) {
        throw new Error(`Unique constraint failed on ChartOfAccount: ${row.account_code}`);
      }
    }

    tables[tableName].push(row);

    const nestedMap: Record<string, { table: string; fk: string }> = {
      'purchaseOrder:items': { table: 'purchaseOrderItem', fk: 'purchase_order_id' },
      'goodsReceipt:items': { table: 'goodsReceiptItem', fk: 'goods_receipt_id' },
      'salesOrder:items': { table: 'salesOrderItem', fk: 'sales_order_id' },
      'deliveryOrder:items': { table: 'deliveryOrderItem', fk: 'delivery_order_id' },
      'invoice:items': { table: 'invoiceItem', fk: 'invoice_id' },
      'journalEntry:items': { table: 'journalEntryItem', fk: 'journal_entry_id' },
      'financeTransaction:items': { table: 'financeTransactionItem', fk: 'transaction_id' },
    };

    for (const [relKey, items] of Object.entries(nested)) {
      const mapping = nestedMap[`${tableName}:${relKey}`];
      if (mapping) {
        for (const item of items) {
          insertRow(mapping.table, { ...item, [mapping.fk]: row.id });
        }
      }
    }
    return row;
  }

  function makeRepo(tableName: string) {
    return {
      findFirst: async (args: any = {}) => {
        const list = tables[tableName].filter((r) => matchesWhere(r, args.where));
        return list.length > 0 ? hydrate(tableName, list[0], args.include) : null;
      },
      findUnique: async (args: any) => {
        const list = tables[tableName].filter((r) => matchesWhere(r, args.where));
        return list.length > 0 ? hydrate(tableName, list[0], args.include) : null;
      },
      findMany: async (args: any = {}) => {
        const list = tables[tableName].filter((r) => matchesWhere(r, args.where));
        if (args.orderBy) {
          const orders = Array.isArray(args.orderBy) ? args.orderBy : [args.orderBy];
          list.sort((a, b) => {
            for (const o of orders) {
              const [field, dir] = Object.entries(o)[0];
              if (a[field] < b[field]) return dir === 'desc' ? 1 : -1;
              if (a[field] > b[field]) return dir === 'desc' ? -1 : 1;
            }
            return 0;
          });
        }
        const sliced = args.take ? list.slice(args.skip || 0, (args.skip || 0) + args.take) : list;
        return sliced.map((r) => hydrate(tableName, r, args.include));
      },
      count: async (args: any = {}) => tables[tableName].filter((r) => matchesWhere(r, args.where)).length,
      create: async (args: any) => {
        const row = insertRow(tableName, args.data);
        return hydrate(tableName, row, args.include);
      },
      createMany: async (args: any) => {
        let count = 0;
        for (const d of args.data || []) {
          insertRow(tableName, d);
          count++;
        }
        return { count };
      },
      update: async (args: any) => {
        const row = tables[tableName].find((r) => matchesWhere(r, args.where));
        if (!row) throw new NotFoundException(`Record not found in ${tableName}`);
        applyUpdateData(row, args.data);
        return hydrate(tableName, row, args.include);
      },
      updateMany: async (args: any) => {
        const matched = tables[tableName].filter((r) => matchesWhere(r, args.where));
        matched.forEach((r) => applyUpdateData(r, args.data));
        return { count: matched.length };
      },
      upsert: async (args: any) => {
        const existing = tables[tableName].find((r) => matchesWhere(r, args.where));
        if (existing) {
          applyUpdateData(existing, args.update);
          return hydrate(tableName, existing, args.include);
        }
        const created = insertRow(tableName, args.create);
        return hydrate(tableName, created, args.include);
      },
      deleteMany: async (args: any = {}) => {
        const before = tables[tableName].length;
        tables[tableName] = tables[tableName].filter((r) => !matchesWhere(r, args.where));
        return { count: before - tables[tableName].length };
      },
      aggregate: async (args: any = {}) => {
        const matched = tables[tableName].filter((r) => matchesWhere(r, args.where));
        const _sum: Record<string, number> = {};
        if (args._sum) {
          for (const field of Object.keys(args._sum)) {
            _sum[field] = matched.reduce((s, r) => s + Number(r[field] || 0), 0);
          }
        }
        return { _sum, _count: { id: matched.length } };
      },
      groupBy: async (args: any) => {
        const matched = tables[tableName].filter((r) => matchesWhere(r, args.where));
        const byField = Array.isArray(args.by) ? args.by[0] : args.by;
        const groups = new Map<string, any[]>();
        for (const r of matched) {
          const key = r[byField];
          const arr = groups.get(key) || [];
          arr.push(r);
          groups.set(key, arr);
        }
        return Array.from(groups.entries()).map(([key, rows]) => {
          const res: any = { [byField]: key };
          if (args._sum) {
            res._sum = {};
            for (const f of Object.keys(args._sum)) {
              res._sum[f] = rows.reduce((s, r) => s + Number(r[f] || 0), 0);
            }
          }
          return res;
        });
      },
    };
  }

  const prisma: any = {
    _tables: tables,
    $executeRaw: async () => 1,
    $transaction: async (cb: (tx: any) => Promise<any>) => {
      // Snapshot for real rollback on error inside transaction
      const snapshot = Object.fromEntries(
        Object.entries(tables).map(([k, arr]) => [k, arr.map((r) => ({ ...r }))]),
      );
      try {
        return await cb(prisma);
      } catch (err) {
        for (const k of Object.keys(tables)) {
          tables[k] = snapshot[k];
        }
        throw err;
      }
    },
  };

  for (const name of Object.keys(tables)) {
    prisma[name] = makeRepo(name);
  }

  return prisma;
}

describe('Tatalora Enterprise ERP Golden Business Scenario & Accounting Reconciliation', () => {
  let prisma: any;
  let emitter: EventEmitter2;
  let coaService: CoaService;
  let glService: GlService;
  let reconciliationService: ReconciliationService;
  let accountingListener: AccountingListener;
  let sequenceService: SequenceService;
  let inventoryService: InventoryService;
  let financeService: FinanceService;
  let purchasingService: PurchasingService;
  let deliveryService: DeliveryService;
  let invoiceService: InvoiceService;
  let paymentService: PaymentService;
  let posService: PosService;
  let posFoundationService: PosFoundationService;

  const companyA = '11111111-1111-1111-1111-111111111111';
  const companyB = '99999999-9999-9999-9999-999999999999';
  const userA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const userB = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const warehouseA = '22222222-2222-2222-2222-222222222222';
  const supplierA = '33333333-3333-3333-3333-333333333333';
  const customerA = '44444444-4444-4444-4444-444444444444';
  const productA = '55555555-5555-5555-5555-555555555555';

  beforeEach(async () => {
    prisma = createStatefulPrisma();
    emitter = new EventEmitter2();
    coaService = new CoaService(prisma);
    glService = new GlService(prisma, coaService);
    reconciliationService = new ReconciliationService(prisma, glService);
    accountingListener = new AccountingListener(glService, prisma);
    sequenceService = new SequenceService();
    inventoryService = new InventoryService(prisma, emitter as any, sequenceService);
    financeService = new FinanceService(prisma, glService);
    const notificationMock: any = { sendToOwners: jest.fn().mockResolvedValue(undefined) };
    const contextResolverMock: any = { resolveContext: jest.fn() };
    posFoundationService = new PosFoundationService(prisma);

    purchasingService = new PurchasingService(
      prisma,
      notificationMock,
      inventoryService,
      emitter as any,
      sequenceService,
    );
    deliveryService = new DeliveryService(
      prisma,
      emitter as any,
      inventoryService,
      sequenceService,
    );
    invoiceService = new InvoiceService(prisma, emitter as any, sequenceService);
    paymentService = new PaymentService(prisma, emitter as any, glService, sequenceService);
    posService = new PosService(
      prisma,
      emitter as any,
      inventoryService,
      notificationMock,
      sequenceService,
      contextResolverMock,
      posFoundationService,
      glService,
    );

    // Wire real synchronous event listeners exactly as NestJS EventEmitterModule does
    emitter.on('sales.completed', (e) => accountingListener.handleSalesCompleted(e));
    emitter.on('invoice.posted', (e) => accountingListener.handleInvoicePosted(e));
    emitter.on('payment.processed', (e) => accountingListener.handlePaymentProcessed(e));
    emitter.on('inventory.valuation', (e) => accountingListener.handleInventoryValuation(e));

    // Seed core tenant master records
    await prisma.company.create({ data: { id: companyA, name: 'PT Tatalora Jaya', currency: 'IDR' } });
    await prisma.company.create({ data: { id: companyB, name: 'Competitor Tenant', currency: 'IDR' } });
    await prisma.user.create({ data: { id: userA, company_id: companyA, name: 'Admin A', status: true } });
    await prisma.user.create({ data: { id: userB, company_id: companyB, name: 'Admin B', status: true } });
    await prisma.warehouse.create({ data: { id: warehouseA, company_id: companyA, code: 'GDG-01', name: 'Gudang Utama' } });
    await prisma.customer.create({ data: { id: supplierA, company_id: companyA, name: 'PT Pemasok Nusantara' } });
    await prisma.customer.create({ data: { id: customerA, company_id: companyA, name: 'Toko Pelanggan B2B' } });
    await prisma.product.create({
      data: {
        id: productA,
        company_id: companyA,
        code: 'SKU-001',
        name: 'Produk Unggulan',
        purchase_price: 50000,
        selling_price: 100000,
        status: true,
      },
    });

    // Seed standard PSAK COA + Kas Utama with Rp10,000,000 opening equity
    await coaService.ensureStandardAccounts(prisma, companyA);
    const kasCoa = await prisma.chartOfAccount.findFirst({
      where: { company_id: companyA, account_code: '1-10001' },
    });
    const equityCoa = await prisma.chartOfAccount.findFirst({
      where: { company_id: companyA, account_code: '3-30001' },
    });
    const kas = await prisma.cashAccount.create({
      data: {
        company_id: companyA,
        code: 'KAS-01',
        name: 'Kas Utama',
        account_type: 'Cash',
        chart_of_account_id: kasCoa.id,
        opening_balance: 10000000,
        current_balance: 0,
        status: true,
      },
    });
    await glService.createJournalEntryWithinTx(prisma, {
      companyId: companyA,
      userId: userA,
      entryDate: new Date(),
      referenceType: 'OPENING_BALANCE',
      referenceId: kas.id,
      description: 'Modal Awal Kas',
      items: [
        { accountId: kasCoa.id, debit: 10000000, credit: 0 },
        { accountId: equityCoa.id, debit: 0, credit: 10000000 },
      ],
    });
  });

  const coaBalance = async (companyId: string, code: string) => {
    const accounts = await glService.getAccountsWithBalances(companyId);
    return accounts.find((a: any) => a.account_code === code)?.balance ?? 0;
  };

  it('executes complete Golden Business Scenario (Scenarios A -> G) with zero reconciliation drift', async () => {
    const kas = await prisma.cashAccount.findFirst({
      where: { company_id: companyA, code: 'KAS-01' },
    });
    expect(kas.current_balance).toBe(10000000);

    // ==================== SCENARIO A: Purchase 100 @ Rp50,000 + GRN + Vendor Bill ====================
    const po = await purchasingService.createPurchaseOrder(companyA, {
      supplierId: supplierA,
      warehouseId: warehouseA,
      status: 'CONFIRMED',
      items: [{ productId: productA, qty: 100, price: 50000 }],
    });
    await purchasingService.receiveGoods(companyA, po.id, {
      warehouseId: warehouseA,
      items: [{ productId: productA, qty: 100 }],
    });
    const vendorBill = await purchasingService.createVendorBill(companyA, po.id, {});

    const stockAfterA = await prisma.warehouseStock.findFirst({
      where: { company_id: companyA, product_id: productA },
    });
    expect(stockAfterA.current_stock).toBe(100);
    expect(vendorBill.remaining_amount).toBe(5000000);
    expect(await coaBalance(companyA, '1-10200')).toBe(5000000); // Persediaan Barang
    expect(await coaBalance(companyA, '2-20100')).toBe(5000000); // Hutang Usaha (AP)

    // ==================== SCENARIO B: Partial Supplier Payment Rp2,000,000 ====================
    await purchasingService.payVendorBill(companyA, vendorBill.id, {
      amount: 2000000,
      cashAccountId: kas.id,
      idempotencyKey: 'pay-ap-1',
    });

    const billAfterB = await prisma.invoice.findUnique({ where: { id: vendorBill.id } });
    const kasAfterB = await prisma.cashAccount.findUnique({ where: { id: kas.id } });
    expect(billAfterB.status).toBe('PARTIALLY PAID');
    expect(billAfterB.remaining_amount).toBe(3000000);
    expect(kasAfterB.current_balance).toBe(8000000);
    expect(await coaBalance(companyA, '2-20100')).toBe(3000000);
    expect(await coaBalance(companyA, '1-10001')).toBe(8000000);

    // ==================== SCENARIO C: POS Cash Sale 10 @ Rp100,000 (COGS 500,000) ====================
    const posSale = await posService.processCheckout(companyA, userA, {
      warehouseId: warehouseA,
      paymentMethod: 'CASH',
      idempotency_key: 'pos-sale-c',
      items: [{ productId: productA, qty: 10 }],
      total: 1000000,
      paidAmount: 1000000,
    });

    const stockAfterC = await prisma.warehouseStock.findFirst({
      where: { company_id: companyA, product_id: productA },
    });
    const kasAfterC = await prisma.cashAccount.findUnique({ where: { id: kas.id } });
    expect(stockAfterC.current_stock).toBe(90);
    expect(kasAfterC.current_balance).toBe(9000000);
    expect(await coaBalance(companyA, '4-40001')).toBe(1000000); // Pendapatan Penjualan
    expect(await coaBalance(companyA, '5-50000')).toBe(500000);  // HPP / COGS
    expect(await coaBalance(companyA, '1-10200')).toBe(4500000); // Persediaan Barang

    // ==================== SCENARIO D: B2B Credit Sale 5 @ Rp100,000 (SO -> Delivery -> Invoice) ====================
    const b2bSo = await prisma.salesOrder.create({
      data: {
        company_id: companyA,
        customer_id: customerA,
        warehouse_id: warehouseA,
        order_number: 'SO/2026/0001',
        order_date: new Date(),
        status: 'CONFIRMED',
        total_amount: 500000,
        payment_status: 'UNPAID',
        items: {
          create: [{ product_id: productA, qty: 5, unit_price: 100000, subtotal: 500000 }],
        },
      },
    });
    await deliveryService.create(
      companyA,
      b2bSo.id,
      {
        warehouseId: warehouseA,
        autoValidate: true,
        items: [{ productId: productA, qty: 5 }],
      },
      userA,
    );
    const arInvoice = await invoiceService.create(
      companyA,
      {
        type: 'AR',
        customer_id: customerA,
        sales_order_id: b2bSo.id,
        status: 'POSTED',
        items: [{ product_id: productA, qty: 5, unit_price: 100000, subtotal: 500000 }],
      },
      userA,
    );

    const stockAfterD = await prisma.warehouseStock.findFirst({
      where: { company_id: companyA, product_id: productA },
    });
    expect(stockAfterD.current_stock).toBe(85);
    expect(arInvoice.status).toBe('POSTED');
    expect(arInvoice.remaining_amount).toBe(500000);
    expect(await coaBalance(companyA, '1-10100')).toBe(500000);  // Piutang Usaha
    expect(await coaBalance(companyA, '4-40001')).toBe(1500000); // Total Gross Sales
    expect(await coaBalance(companyA, '5-50000')).toBe(750000);  // COGS = 500k + 250k
    expect(await coaBalance(companyA, '1-10200')).toBe(4250000); // Inventory

    // ==================== SCENARIO E: Partial AR Customer Payment Rp200,000 ====================
    await paymentService.create(
      companyA,
      {
        customerId: customerA,
        invoiceId: arInvoice.id,
        cashAccountId: kas.id,
        amount: 200000,
        paymentMethod: 'CASH',
        idempotencyKey: 'pay-ar-1',
      },
      userA,
    );

    const arAfterE = await prisma.invoice.findUnique({ where: { id: arInvoice.id } });
    const kasAfterE = await prisma.cashAccount.findUnique({ where: { id: kas.id } });
    expect(arAfterE.status).toBe('PARTIALLY PAID');
    expect(arAfterE.remaining_amount).toBe(300000);
    expect(kasAfterE.current_balance).toBe(9200000);
    expect(await coaBalance(companyA, '1-10100')).toBe(300000);

    // ==================== SCENARIO F: POS Return 2 Units @ Rp100,000 (RESTOCK) ====================
    await posService.processRefund(companyA, userA, {
      salesOrderId: posSale.id,
      refundAmount: 200000,
      reason: 'Pelanggan tukar barang',
      disposition: 'RESTOCK',
      items: [{ productId: productA, qty: 2 }],
    });

    const stockAfterF = await prisma.warehouseStock.findFirst({
      where: { company_id: companyA, product_id: productA },
    });
    const kasAfterF = await prisma.cashAccount.findUnique({ where: { id: kas.id } });
    expect(stockAfterF.current_stock).toBe(87);
    expect(kasAfterF.current_balance).toBe(9000000);
    expect(await coaBalance(companyA, '4-40200')).toBe(200000);  // Retur Penjualan
    expect(await coaBalance(companyA, '5-50000')).toBe(650000);  // Net COGS
    expect(await coaBalance(companyA, '1-10200')).toBe(4350000); // Restored FIFO Asset

    // ==================== SCENARIO G: Full Enterprise Reconciliation ====================
    const pnl = await financeService.getProfitLossReport(companyA);
    expect(pnl.totalRevenue).toBe(1500000);
    expect(pnl.totalContraRevenue).toBe(200000);
    expect(pnl.netRevenue).toBe(1300000);
    expect(pnl.totalCogs).toBe(650000);
    expect(pnl.grossProfit).toBe(650000);
    expect(pnl.netProfit).toBe(650000);

    const bs = await financeService.getBalanceSheetReport(companyA);
    expect(bs.totalAssets).toBe(13650000);       // 9,000,000 Cash + 300,000 AR + 4,350,000 Inventory
    expect(bs.totalLiabilities).toBe(3000000);   // 3,000,000 AP
    expect(bs.totalEquity).toBe(10650000);       // 10,000,000 Capital + 650,000 Net Profit
    expect(bs.isBalanced).toBe(true);
    for (const row of [...bs.assets, ...bs.liabilities, ...bs.equity]) {
      expect(Number.isFinite(row.amount)).toBe(true);
      expect(row.amount).toBe(row.balance);
    }

    const arAging = await glService.getARAging(companyA);
    expect(arAging.summary.totalOutstanding).toBe(300000);

    const apAging = await glService.getAPAging(companyA);
    expect(apAging.summary.totalOutstanding).toBe(3000000);

    const recon = await reconciliationService.runFullReconciliation(companyA);
    expect(recon.allPassed).toBe(true);
    expect(recon.trialBalance.passed).toBe(true);
    expect(recon.trialBalance.difference).toBe(0);
    expect(recon.accountingEquation.passed).toBe(true);
    expect(recon.cashSubledgerVsGl.passed).toBe(true);
    expect(recon.arSubledgerVsGl.passed).toBe(true);
    expect(recon.apSubledgerVsGl.passed).toBe(true);
    expect(recon.inventorySubledgerVsGl.passed).toBe(true);
  });

  it('applies POS PBJT 10% + Service Fee 5% with Output Tax GL split and prevents CashAccount double-counting on Finance cash-in/cash-out', async () => {
    const kas = await prisma.cashAccount.findFirst({
      where: { company_id: companyA, code: 'KAS-01' },
    });
    await posFoundationService.upsertSetting(companyA, userA, {
      key: 'business_profile',
      value: 'FNB',
    });
    await posFoundationService.upsertSetting(companyA, userA, {
      key: 'tax_enabled',
      value: true,
    });
    await posFoundationService.upsertSetting(companyA, userA, {
      key: 'tax_rate_percent',
      value: 10,
    });
    await posFoundationService.upsertSetting(companyA, userA, {
      key: 'service_fee_enabled',
      value: true,
    });
    await posFoundationService.upsertSetting(companyA, userA, {
      key: 'service_fee_percent',
      value: 5,
    });

    await inventoryService.receiveStock(prisma, {
      companyId: companyA,
      warehouseId: warehouseA,
      productId: productA,
      quantity: 10,
      unitCost: 50000,
      referenceType: 'IN',
      referenceId: 'init-tax-test',
      userId: userA,
    });

    // Subtotal 100,000 + PBJT 10% (10,000) + Service Fee 5% (5,000) = 115,000
    const sale = await posService.processCheckout(companyA, userA, {
      warehouseId: warehouseA,
      paymentMethod: 'CASH',
      idempotency_key: 'pos-fnb-tax-1',
      items: [{ productId: productA, qty: 1 }],
      total: 115000,
      paidAmount: 115000,
    });

    expect(sale.total_amount).toBe(115000);
    expect(await coaBalance(companyA, '4-40001')).toBe(105000); // Subtotal + Service Fee
    expect(await coaBalance(companyA, '2-20500')).toBe(10000);  // PBJT Output Tax

    // Finance Cash-In 500,000 and Cash-Out 150,000 must adjust CashAccount EXACTLY once
    await financeService.createCashIn({
      companyId: companyA,
      cashAccountId: kas.id,
      transactionNo: 'CI-001',
      transactionDate: new Date(),
      description: 'Modal Tambahan',
      amount: 500000,
      categoryId: '',
      userId: userA,
      debitAccountId: kas.chart_of_account_id,
      creditAccountId: '',
    });
    await financeService.createCashOut({
      companyId: companyA,
      cashAccountId: kas.id,
      transactionNo: 'CO-001',
      transactionDate: new Date(),
      description: 'Biaya Listrik',
      amount: 150000,
      categoryId: '',
      userId: userA,
      debitAccountId: '',
      creditAccountId: kas.chart_of_account_id,
    });

    const kasUpdated = await prisma.cashAccount.findUnique({ where: { id: kas.id } });
    // 10,000,000 + 115,000 + 500,000 - 150,000 = 10,465,000 (NOT doubled!)
    expect(kasUpdated.current_balance).toBe(10465000);
    expect(await coaBalance(companyA, '1-10001')).toBe(10465000);
  });

  it('rejects unbalanced journals, closed periods, over-delivery, over-payment, over-refund, and enforces tenant isolation', async () => {
    const kasCoa = await prisma.chartOfAccount.findFirst({
      where: { company_id: companyA, account_code: '1-10001' },
    });
    const revCoa = await prisma.chartOfAccount.findFirst({
      where: { company_id: companyA, account_code: '4-40001' },
    });

    // 1. Unbalanced Journal rejected
    await expect(
      glService.createJournalEntryWithinTx(prisma, {
        companyId: companyA,
        userId: userA,
        entryDate: new Date(),
        referenceType: 'MANUAL',
        referenceId: 'bad-1',
        items: [
          { accountId: kasCoa.id, debit: 100000, credit: 0 },
          { accountId: revCoa.id, debit: 0, credit: 90000 },
        ],
      }),
    ).rejects.toThrow(/unbalanced/i);

    // 2. Closed period rejected
    const pastDate = new Date('2020-01-15T10:00:00Z');
    await prisma.accountingPeriod.create({
      data: {
        company_id: companyA,
        year: 2020,
        month: 1,
        start_date: new Date('2020-01-01T00:00:00Z'),
        end_date: new Date('2020-01-31T23:59:59Z'),
        status: 'CLOSED',
      },
    });
    await expect(
      glService.createJournalEntryWithinTx(prisma, {
        companyId: companyA,
        userId: userA,
        entryDate: pastDate,
        referenceType: 'MANUAL',
        referenceId: 'closed-1',
        items: [
          { accountId: kasCoa.id, debit: 100000, credit: 0 },
          { accountId: revCoa.id, debit: 0, credit: 100000 },
        ],
      }),
    ).rejects.toThrow(/ACCOUNTING_PERIOD_CLOSED/);

    // 3. Disallow negative stock by default & 4. Over-delivery / Cross-tenant guard
    await expect(
      posService.processCheckout(companyA, userA, {
        warehouseId: warehouseA,
        paymentMethod: 'CASH',
        idempotency_key: 'neg-stock-1',
        items: [{ productId: productA, qty: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);

    await inventoryService.receiveStock(prisma, {
      companyId: companyA,
      warehouseId: warehouseA,
      productId: productA,
      quantity: 5,
      unitCost: 50000,
      referenceType: 'IN',
      referenceId: 'in-1',
      userId: userA,
    });

    const so = await prisma.salesOrder.create({
      data: {
        company_id: companyA,
        customer_id: customerA,
        warehouse_id: warehouseA,
        order_number: 'SO-GUARD-1',
        order_date: new Date(),
        status: 'CONFIRMED',
        total_amount: 500000,
        items: { create: [{ product_id: productA, qty: 5, unit_price: 100000, subtotal: 500000 }] },
      },
    });

    await expect(
      deliveryService.create(
        companyA,
        so.id,
        { items: [{ productId: productA, qty: 6 }] },
        userA,
      ),
    ).rejects.toThrow(BadRequestException);

    // Cross-tenant attempt by companyB on companyA SO/Invoice
    await expect(
      deliveryService.create(
        companyB,
        so.id,
        { items: [{ productId: productA, qty: 1 }] },
        userB,
      ),
    ).rejects.toThrow(NotFoundException);

    const inv = await invoiceService.create(
      companyA,
      {
        type: 'AR',
        customer_id: customerA,
        sales_order_id: so.id,
        status: 'POSTED',
        items: [{ product_id: productA, qty: 5, unit_price: 100000, subtotal: 500000 }],
      },
      userA,
    );

    // Over-payment rejected
    await expect(
      paymentService.create(
        companyA,
        { invoiceId: inv.id, customerId: customerA, amount: 600000, paymentMethod: 'CASH' },
        userA,
      ),
    ).rejects.toThrow(BadRequestException);

    // Over-refund rejected (> sold qty / total_amount)
    const posSaleGuard = await posService.processCheckout(companyA, userA, {
      warehouseId: warehouseA,
      paymentMethod: 'CASH',
      idempotency_key: 'pos-refund-guard',
      items: [{ productId: productA, qty: 2 }],
    });
    await expect(
      posService.processRefund(companyA, userA, {
        salesOrderId: posSaleGuard.id,
        refundAmount: 200000,
        reason: 'Over return qty',
        disposition: 'RESTOCK',
        items: [{ productId: productA, qty: 3 }],
      }),
    ).rejects.toThrow(BadRequestException);

    // Zero tenant leakage to companyB COA
    expect(await coaBalance(companyB, '1-10001')).toBe(0);
    expect(await coaBalance(companyB, '1-10100')).toBe(0);
  });
});
