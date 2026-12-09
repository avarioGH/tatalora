import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PosFoundationService } from './pos-foundation.service';

describe('PosFoundationService (Phase 1)', () => {
  let service: PosFoundationService;
  let mockPrisma: any;

  const companyId = '11111111-1111-1111-1111-111111111111';
  const warehouseId = '22222222-2222-2222-2222-222222222222';
  const outletId = '33333333-3333-3333-3333-333333333333';
  const terminalId = '44444444-4444-4444-4444-444444444444';

  beforeEach(() => {
    mockPrisma = {
      warehouse: {
        findFirst: jest.fn().mockResolvedValue({ id: warehouseId, company_id: companyId }),
      },
      posOutlet: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation((args) => Promise.resolve({ id: outletId, ...args.data })),
        update: jest.fn().mockImplementation((args) => Promise.resolve({ id: outletId, ...args.data })),
      },
      posTerminal: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation((args) => Promise.resolve({ id: terminalId, ...args.data })),
      },
      posShift: {
        count: jest.fn().mockResolvedValue(0),
      },
      cashAccount: {
        findFirst: jest.fn().mockResolvedValue({ id: 'ca-1', company_id: companyId, status: true }),
      },
      posPaymentMapping: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation((args) => Promise.resolve({ id: 'pm-1', ...args.data })),
      },
      posSetting: {
        findMany: jest.fn().mockResolvedValue([
          { outlet_id: null, terminal_id: null, key: 'allow_negative_stock', value: false },
          { outlet_id: outletId, terminal_id: null, key: 'allow_negative_stock', value: true },
          { outlet_id: outletId, terminal_id: terminalId, key: 'receipt_paper_size', value: '58mm' },
        ]),
      },
    };
    service = new PosFoundationService(mockPrisma);
  });

  it('creates an outlet and rejects duplicate code', async () => {
    const created = await service.createOutlet(companyId, {
      code: 'OUT-01',
      name: 'Main Store',
      warehouse_id: warehouseId,
    });
    expect(created.code).toBe('OUT-01');

    mockPrisma.posOutlet.findFirst.mockResolvedValue({ id: outletId });
    await expect(
      service.createOutlet(companyId, {
        code: 'OUT-01',
        name: 'Dup Store',
        warehouse_id: warehouseId,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects cross-tenant warehouse on outlet creation', async () => {
    mockPrisma.warehouse.findFirst.mockResolvedValue(null);
    await expect(
      service.createOutlet(companyId, {
        code: 'OUT-02',
        name: 'Bad Store',
        warehouse_id: '99999999-9999-9999-9999-999999999999',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('prevents deactivating outlet with open shifts', async () => {
    mockPrisma.posOutlet.findFirst.mockResolvedValue({ id: outletId, company_id: companyId });
    mockPrisma.posShift.count.mockResolvedValue(1);
    await expect(
      service.updateOutlet(companyId, outletId, { status: false }),
    ).rejects.toThrow(BadRequestException);
  });

  it('resolves settings with ORG -> OUTLET -> TERMINAL precedence', async () => {
    const effective = await service.getEffectiveSettings(companyId, outletId, terminalId);
    expect(effective.allow_negative_stock).toEqual({ value: true, scope: 'OUTLET' });
    expect(effective.receipt_paper_size).toEqual({ value: '58mm', scope: 'TERMINAL' });
  });
});
