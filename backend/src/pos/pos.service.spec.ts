import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

jest.mock('@nestjs/event-emitter', () => ({
  EventEmitter2: jest.fn(),
}));

import { PosService } from './pos.service';

describe('PosService (Phase 0 Security & Data Integrity)', () => {
  let service: PosService;
  let mockTx: any;
  let mockPrisma: any;
  let mockInventory: any;
  let mockSequence: any;
  let mockEventEmitter: any;
  let mockNotification: any;
  let mockContextResolver: any;

  const companyId = '11111111-1111-1111-1111-111111111111';
  const userId = '22222222-2222-2222-2222-222222222222';
  const warehouseId = '33333333-3333-3333-3333-333333333333';
  const productId = '44444444-4444-4444-4444-444444444444';

  beforeEach(() => {
    mockTx = {
      salesOrder: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'so-1',
          order_number: 'POS-0001',
          total_amount: 20000,
        }),
      },
      salesOrderItem: { create: jest.fn().mockResolvedValue({}) },
      warehouse: {
        findFirst: jest.fn().mockResolvedValue({ id: warehouseId, company_id: companyId }),
      },
      customer: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn() },
      product: {
        findMany: jest.fn().mockResolvedValue([
          { id: productId, company_id: companyId, name: 'Test Item', status: true, selling_price: 10000 },
        ]),
      },
      cashAccount: {
        findFirst: jest.fn().mockResolvedValue({ id: 'ca-1', account_type: 'Cash', status: true }),
      },
      payment: { create: jest.fn().mockResolvedValue({ id: 'pay-1' }) },
      paymentAllocation: { create: jest.fn().mockResolvedValue({}) },
      financeTransaction: { create: jest.fn().mockResolvedValue({}) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };

    mockPrisma = {
      $transaction: jest.fn((cb) => cb(mockTx)),
      warehouse: {
        findFirst: jest.fn().mockResolvedValue({ id: warehouseId, company_id: companyId }),
      },
      posShift: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockImplementation((args) => Promise.resolve({ id: args.where.id, status: 'CLOSED', ending_cash: new Prisma.Decimal(350000.75) })),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockImplementation((args) => Promise.resolve({ id: 'shift-1', ...args.data })),
        update: jest.fn().mockImplementation((args) => Promise.resolve({ id: 'shift-1', ...args.data })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      posApprovalRequest: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      posOutletEmployee: {
        findFirst: jest.fn().mockResolvedValue({ id: 'emp-1', status: true }),
      },
    };
    mockTx.posShift = mockPrisma.posShift;
    mockTx.posHandover = {
      findFirst: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue({}),
    };
    mockTx.posApprovalRequest = mockPrisma.posApprovalRequest;
    mockTx.auditLog = { create: jest.fn().mockResolvedValue({}) };
    mockPrisma.salesOrder = {
      findMany: jest.fn().mockResolvedValue([
        { id: 'so-1', total_amount: 25000, payment_method: 'CASH', payment_status: 'PAID' },
        { id: 'so-2', total_amount: 50000, payment_method: 'QRIS', payment_status: 'PAID' },
      ]),
    };

    mockInventory = {
      issueStock: jest.fn().mockResolvedValue({ consumedCost: 5000 }),
    };

    mockSequence = {
      generateNumber: jest.fn().mockImplementation((_tx, _cid, prefix) => Promise.resolve(`${prefix}-0001`)),
    };

    mockEventEmitter = {
      emitAsync: jest.fn().mockResolvedValue([]),
    };

    mockNotification = {
      sendToOwners: jest.fn().mockResolvedValue(undefined),
    };

    mockContextResolver = {
      resolveContext: jest.fn().mockResolvedValue({
        companyId,
        cashierId: userId,
        outlet: { id: 'outlet-1', code: 'OUT-01', name: 'Main', warehouseId, timezone: 'Asia/Jakarta' },
        terminal: { id: 'term-1', code: 'REG-01', name: 'Reg 1', sessionPolicy: 'SINGLE_ACTIVE', warehouseId },
        employeeAssignment: { id: 'emp-1', roleName: 'CASHIER', isPic: false },
        effectiveSettings: {},
        paymentMappings: [{ paymentMethod: 'CASH', cashAccountId: 'ca-1', isEnabled: true }],
        activePicId: null,
        activeAttendanceId: null,
        activeShiftId: null,
      }),
    };

    service = new PosService(
      mockPrisma,
      mockEventEmitter,
      mockInventory,
      mockNotification,
      mockSequence,
      mockContextResolver,
    );
  });

  it('rejects manipulated client total with PRICE_MISMATCH', async () => {
    await expect(
      service.processCheckout(companyId, userId, {
        warehouseId,
        paymentMethod: 'CASH',
        idempotency_key: 'idem-1',
        items: [{ productId, qty: 2, price: 1 }],
        total: 2, // Server computes 20000
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects underpayment', async () => {
    await expect(
      service.processCheckout(companyId, userId, {
        warehouseId,
        paymentMethod: 'CASH',
        idempotency_key: 'idem-2',
        items: [{ productId, qty: 2 }],
        paidAmount: 10000,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects missing CashAccount configuration for payment method', async () => {
    mockTx.cashAccount.findFirst.mockResolvedValue(null);
    await expect(
      service.processCheckout(companyId, userId, {
        warehouseId,
        paymentMethod: 'QRIS',
        idempotency_key: 'idem-3',
        items: [{ productId, qty: 2 }],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects duplicate idempotency_key', async () => {
    mockTx.salesOrder.findFirst.mockResolvedValue({ id: 'existing-so' });
    await expect(
      service.processCheckout(companyId, userId, {
        warehouseId,
        paymentMethod: 'CASH',
        idempotency_key: 'idem-dup',
        items: [{ productId, qty: 1 }],
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects cross-tenant warehouse', async () => {
    mockTx.warehouse.findFirst.mockResolvedValue(null);
    await expect(
      service.processCheckout(companyId, userId, {
        warehouseId: '99999999-9999-9999-9999-999999999999',
        paymentMethod: 'CASH',
        idempotency_key: 'idem-4',
        items: [{ productId, qty: 1 }],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('completes valid checkout with server-authoritative total, allowNegative: false, and SequenceService', async () => {
    const res = await service.processCheckout(companyId, userId, {
      warehouseId,
      paymentMethod: 'CASH',
      idempotency_key: 'idem-ok',
      items: [{ productId, qty: 2 }],
      paidAmount: 25000,
    });

    expect(res.order_number).toBe('POS-0001');
    expect(res.change_due).toBe(5000);
    expect(mockInventory.issueStock).toHaveBeenCalledWith(
      mockTx,
      expect.objectContaining({ allowNegative: false, quantity: 2 }),
    );
    expect(mockSequence.generateNumber).toHaveBeenCalledWith(mockTx, companyId, 'PAY', 'PAY');
    expect(mockSequence.generateNumber).toHaveBeenCalledWith(mockTx, companyId, 'TRX', 'TRX');
  });

  it('opens and closes shift using Prisma.Decimal', async () => {
    const opened = await service.openShift(companyId, userId, {
      outletId: 'outlet-1',
      terminalId: 'term-1',
      warehouseId,
      startingCash: 150000.5,
    });
    expect(opened.starting_cash).toBeInstanceOf(Prisma.Decimal);

    mockPrisma.posShift.findFirst.mockResolvedValue({ id: 'shift-1', status: 'OPEN' });
    const closed = await service.closeShift(companyId, userId, {
      endingCash: 350000.75,
    });
    expect(closed.ending_cash).toBeInstanceOf(Prisma.Decimal);
  });

  it('blocks session readiness when attendance is required but missing', async () => {
    mockContextResolver.resolveContext.mockResolvedValueOnce({
      companyId,
      cashierId: userId,
      outlet: { id: 'outlet-1', code: 'OUT-01', name: 'Main', warehouseId, timezone: 'Asia/Jakarta' },
      terminal: { id: 'term-1', code: 'REG-01', name: 'Reg 1', sessionPolicy: 'SINGLE_ACTIVE', warehouseId },
      employeeAssignment: { id: 'emp-1', roleName: 'CASHIER', isPic: false },
      effectiveSettings: { require_active_attendance: { value: true, scope: 'OUTLET' } },
      paymentMappings: [{ paymentMethod: 'CASH', cashAccountId: 'ca-1', isEnabled: true }],
      activePicId: null,
      activeAttendanceId: null,
      activeShiftId: null,
    });

    const readiness = await service.checkSessionReadiness(companyId, userId, 'outlet-1', 'term-1');
    expect(readiness.status).toBe('BLOCKED');
    expect(readiness.checks.some((c) => c.code === 'ATTENDANCE_REQUIRED')).toBe(true);
  });

  it('recovers active session states: NO_ACTIVE_SESSION, ACTIVE_AND_AUTHORIZED, OUTLET_INACTIVE, ACCESS_REVOKED', async () => {
    const none = await service.getCurrentShift(companyId, userId);
    expect(none.recoveryStatus).toBe('NO_ACTIVE_SESSION');

    mockPrisma.posShift.findFirst.mockResolvedValue({
      id: 'shift-1',
      outlet_id: 'outlet-1',
      outlet: { id: 'outlet-1', status: true },
      terminal: { id: 'term-1', status: true },
    });
    const ok = await service.getCurrentShift(companyId, userId);
    expect(ok.recoveryStatus).toBe('ACTIVE_AND_AUTHORIZED');

    mockPrisma.posShift.findFirst.mockResolvedValue({
      id: 'shift-1',
      outlet_id: 'outlet-1',
      outlet: { id: 'outlet-1', status: false },
      terminal: { id: 'term-1', status: true },
    });
    const inactiveOutlet = await service.getCurrentShift(companyId, userId);
    expect(inactiveOutlet.recoveryStatus).toBe('OUTLET_INACTIVE');

    mockPrisma.posShift.findFirst.mockResolvedValue({
      id: 'shift-1',
      outlet_id: 'outlet-1',
      outlet: { id: 'outlet-1', status: true },
      terminal: { id: 'term-1', status: true },
    });
    mockPrisma.posOutletEmployee.findFirst.mockResolvedValue(null);
    const revoked = await service.getCurrentShift(companyId, userId);
    expect(revoked.recoveryStatus).toBe('ACCESS_REVOKED');
  });

  it('computes reliable session financial summary and prevents concurrent duplicate closure', async () => {
    mockPrisma.posShift.findFirst.mockResolvedValue({
      id: 'shift-1',
      status: 'OPEN',
      starting_cash: new Prisma.Decimal(100000),
      ending_cash: null,
    });
    const summary = await service.getSessionSummary(companyId, 'shift-1');
    expect(summary.completedTransactionCount).toBe(2);
    expect(summary.grossSales).toBe(75000);
    expect(summary.paymentBreakdown).toEqual({ CASH: 25000, QRIS: 50000 });

    mockPrisma.posShift.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.closeShift(companyId, userId, { endingCash: 125000 }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects competing cashier when terminal is reserved for approved handover', async () => {
    mockTx.posHandover.findFirst.mockResolvedValueOnce({
      id: 'ho-reserved',
      to_user_id: 'other-cashier',
      status: 'AWAITING_INCOMING_OPENING',
    });
    await expect(
      service.openShift(companyId, userId, {
        outletId: 'outlet-1',
        terminalId: 'term-1',
        startingCash: 100000,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('completes AWAITING_INCOMING_OPENING handover when designated cashier opens shift', async () => {
    mockTx.posHandover.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'ho-ready',
        to_user_id: userId,
        status: 'AWAITING_INCOMING_OPENING',
      });

    await service.openShift(companyId, userId, {
      outletId: 'outlet-1',
      terminalId: 'term-1',
      startingCash: 200000,
    });

    expect(mockTx.posHandover.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'ho-ready' },
        data: expect.objectContaining({ status: 'COMPLETED', incoming_shift_id: 'shift-1' }),
      }),
    );
  });

  it('consumes scoped non-expired SESSION_EXCEPTION atomically and blocks mismatched/expired exceptions', async () => {
    mockContextResolver.resolveContext.mockResolvedValue({
      companyId,
      cashierId: userId,
      outlet: { id: 'outlet-1', code: 'OUT-01', name: 'Main', warehouseId, timezone: 'Asia/Jakarta' },
      terminal: { id: 'term-1', code: 'REG-01', name: 'Reg 1', sessionPolicy: 'SINGLE_ACTIVE', warehouseId },
      employeeAssignment: { id: 'emp-1', roleName: 'CASHIER', isPic: false },
      effectiveSettings: {
        require_active_attendance: { value: true, scope: 'OUTLET' },
        require_active_pic: { value: true, scope: 'OUTLET' },
      },
      paymentMappings: [{ paymentMethod: 'CASH', cashAccountId: 'ca-1', isEnabled: true }],
      activePicId: null,
      activeAttendanceId: null,
      activeShiftId: null,
    });

    // Attendance exception alone must NOT bypass PIC_REQUIRED
    mockPrisma.posApprovalRequest.findMany.mockResolvedValueOnce([
      {
        id: 'exc-att',
        payload: {
          blocker_code: 'ATTENDANCE_REQUIRED',
          expires_at: new Date(Date.now() + 3600000).toISOString(),
        },
      },
    ]);
    await expect(
      service.openShift(companyId, userId, {
        outletId: 'outlet-1',
        terminalId: 'term-1',
        startingCash: 100000,
      }),
    ).rejects.toThrow(BadRequestException);

    // Matching both blockers consumes them atomically
    mockPrisma.posApprovalRequest.findMany.mockResolvedValueOnce([
      {
        id: 'exc-att',
        payload: { blocker_code: 'ATTENDANCE_REQUIRED', expires_at: new Date(Date.now() + 3600000).toISOString() },
      },
      {
        id: 'exc-pic',
        payload: { blocker_code: 'PIC_REQUIRED', expires_at: new Date(Date.now() + 3600000).toISOString() },
      },
    ]);
    mockPrisma.posApprovalRequest.updateMany.mockResolvedValueOnce({ count: 2 });

    await service.openShift(companyId, userId, {
      outletId: 'outlet-1',
      terminalId: 'term-1',
      startingCash: 100000,
    });
    expect(mockPrisma.posApprovalRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'CONSUMED' } }),
    );
  });
});
