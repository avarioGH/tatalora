import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PosContextResolver } from './pos-context.resolver';

describe('PosContextResolver (D4.1)', () => {
  let resolver: PosContextResolver;
  let mockPrisma: any;
  let mockFoundation: any;
  let mockWorkforce: any;

  const companyId = '11111111-1111-1111-1111-111111111111';
  const cashierId = '22222222-2222-2222-2222-222222222222';
  const outletId = '33333333-3333-3333-3333-333333333333';
  const terminalId = '44444444-4444-4444-4444-444444444444';
  const warehouseId = '55555555-5555-5555-5555-555555555555';

  beforeEach(() => {
    mockPrisma = {
      posOutlet: {
        findFirst: jest.fn().mockResolvedValue({
          id: outletId,
          company_id: companyId,
          code: 'OUT-01',
          name: 'Main Store',
          warehouse_id: warehouseId,
          timezone: 'Asia/Jakarta',
          status: true,
        }),
      },
      posTerminal: {
        findFirst: jest.fn().mockResolvedValue({
          id: terminalId,
          company_id: companyId,
          outlet_id: outletId,
          code: 'REG-01',
          name: 'Register 1',
          session_policy: 'SINGLE_ACTIVE',
          warehouse_id: null,
          status: true,
        }),
      },
      posOutletEmployee: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'emp-1',
          role_name: 'CASHIER',
          is_pic: false,
          status: true,
        }),
      },
      warehouse: {
        findFirst: jest.fn().mockResolvedValue({ id: warehouseId, company_id: companyId }),
      },
      posPaymentMapping: {
        findMany: jest.fn().mockResolvedValue([
          { payment_method: 'CASH', cash_account_id: 'ca-1', is_enabled: true },
        ]),
      },
      posAttendanceSession: { findFirst: jest.fn().mockResolvedValue({ id: 'att-1' }) },
      posShift: { findFirst: jest.fn().mockResolvedValue(null) },
    };

    mockFoundation = {
      getEffectiveSettings: jest.fn().mockResolvedValue({
        require_open_shift: { value: true, scope: 'ORGANIZATION' },
      }),
    };

    mockWorkforce = {
      resolveActivePic: jest.fn().mockResolvedValue({ status: 'PIC_ASSIGNED', pic: { id: 'pic-1' } }),
    };

    resolver = new PosContextResolver(mockPrisma, mockFoundation, mockWorkforce);
  });

  it('resolves valid authenticated POS operational context', async () => {
    const ctx = await resolver.resolveContext(companyId, cashierId, outletId, terminalId);
    expect(ctx.companyId).toBe(companyId);
    expect(ctx.outlet.id).toBe(outletId);
    expect(ctx.terminal.id).toBe(terminalId);
    expect(ctx.terminal.warehouseId).toBe(warehouseId);
    expect(ctx.activePicId).toBe('pic-1');
    expect(ctx.activeAttendanceId).toBe('att-1');
  });

  it('rejects inactive outlet', async () => {
    mockPrisma.posOutlet.findFirst.mockResolvedValue({ id: outletId, status: false });
    await expect(
      resolver.resolveContext(companyId, cashierId, outletId, terminalId),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects terminal belonging to another outlet', async () => {
    mockPrisma.posTerminal.findFirst.mockResolvedValue({
      id: terminalId,
      outlet_id: 'other-outlet',
      status: true,
    });
    await expect(
      resolver.resolveContext(companyId, cashierId, outletId, terminalId),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects unauthorized employee outlet access', async () => {
    mockPrisma.posOutletEmployee.findFirst.mockResolvedValue(null);
    await expect(
      resolver.resolveContext(companyId, cashierId, outletId, terminalId),
    ).rejects.toThrow(ForbiddenException);
  });
});
