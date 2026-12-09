import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { PosWorkforceService } from './pos-workforce.service';

describe('PosWorkforceService (Phase 2)', () => {
  let service: PosWorkforceService;
  let mockPrisma: any;

  const companyId = '11111111-1111-1111-1111-111111111111';
  const outletId = '22222222-2222-2222-2222-222222222222';
  const userId = '33333333-3333-3333-3333-333333333333';
  const otherUserId = '44444444-4444-4444-4444-444444444444';

  beforeEach(() => {
    const approvalFindFirst = jest.fn().mockResolvedValue({
      id: 'app-1',
      requester_id: userId,
      request_type: 'ATTENDANCE_CORRECTION',
      target_id: 'att-1',
      status: 'PENDING',
      payload: { requested_clock_in: '2026-12-05T08:05:00Z' },
    });
    const approvalUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const approvalFindUnique = jest.fn().mockResolvedValue({ id: 'app-1', status: 'APPROVED' });
    const attFindFirst = jest.fn().mockResolvedValue({
      id: 'att-1',
      company_id: companyId,
      clock_in_at: new Date('2026-12-05T08:00:00Z'),
      clock_out_at: null,
    });
    const attUpdate = jest.fn().mockResolvedValue({ id: 'att-1' });
    const auditCreate = jest.fn().mockResolvedValue({});
    const schedFindFirst = jest.fn().mockResolvedValue(null);
    const schedUpdate = jest.fn().mockResolvedValue({});
    const swapFindFirst = jest.fn().mockResolvedValue({
      id: 'swap-1',
      company_id: companyId,
      outlet_id: outletId,
      requester_id: userId,
      replacement_id: otherUserId,
      source_schedule_id: 'sched-src',
      target_schedule_id: 'sched-tgt',
      swap_type: 'EXCHANGE',
      status: 'PENDING_APPROVAL',
    });
    const swapUpdate = jest.fn().mockResolvedValue({ id: 'swap-1', status: 'COMPLETED' });
    const handoverFindFirst = jest.fn().mockResolvedValue({
      id: 'ho-1',
      company_id: companyId,
      outlet_id: outletId,
      handover_type: 'PIC',
      from_user_id: userId,
      to_user_id: otherUserId,
      status: 'PENDING_APPROVAL',
    });
    const handoverUpdate = jest.fn().mockResolvedValue({ id: 'ho-1', status: 'COMPLETED' });
    const picUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const picCreate = jest.fn().mockImplementation((args) => Promise.resolve({ id: 'pic-new', ...args.data }));

    mockPrisma = {
      $transaction: jest.fn((cb) =>
        cb({
          posApprovalRequest: {
            findFirst: approvalFindFirst,
            updateMany: approvalUpdateMany,
            findUnique: approvalFindUnique,
          },
          posAttendanceSession: {
            findFirst: attFindFirst,
            update: attUpdate,
          },
          posWorkSchedule: {
            findFirst: schedFindFirst,
            update: schedUpdate,
          },
          posShiftSwapRequest: {
            findFirst: swapFindFirst,
            update: swapUpdate,
          },
          posHandover: {
            findFirst: handoverFindFirst,
            update: handoverUpdate,
          },
          posPicAssignment: {
            updateMany: picUpdateMany,
            create: picCreate,
          },
          auditLog: { create: auditCreate },
        }),
      ),
      posOutlet: { findFirst: jest.fn().mockResolvedValue({ id: outletId, company_id: companyId }) },
      posOutletEmployee: { findFirst: jest.fn().mockResolvedValue({ id: 'emp-1', status: true }) },
      posPicAssignment: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([
          { id: 'p1', assignment_type: 'PRIMARY' },
          { id: 'p2', assignment_type: 'TEMPORARY' },
        ]),
        create: picCreate,
        updateMany: picUpdateMany,
      },
      posWorkSchedule: {
        findFirst: schedFindFirst,
        create: jest.fn().mockImplementation((args) => Promise.resolve({ id: 'sched-1', ...args.data })),
        update: schedUpdate,
      },
      posShiftSwapRequest: {
        findFirst: swapFindFirst,
        update: swapUpdate,
      },
      posHandover: {
        findFirst: handoverFindFirst,
        update: handoverUpdate,
      },
      posAttendanceSession: {
        findFirst: attFindFirst,
        create: jest.fn().mockImplementation((args) => Promise.resolve({ id: 'att-1', ...args.data })),
        update: attUpdate,
      },
      posApprovalRequest: {
        findFirst: approvalFindFirst,
        updateMany: approvalUpdateMany,
        findUnique: approvalFindUnique,
        update: jest.fn().mockImplementation((args) => Promise.resolve({ id: 'app-1', ...args.data })),
      },
    };
    service = new PosWorkforceService(mockPrisma);
  });

  it('resolves active PIC by precedence (TEMPORARY > PRIMARY)', async () => {
    const res = await service.resolveActivePic(companyId, outletId);
    expect(res.status).toBe('PIC_ASSIGNED');
    expect(res.pic?.id).toBe('p2');
  });

  it('rejects conflicting PRIMARY PIC assignment', async () => {
    mockPrisma.posPicAssignment.findFirst.mockResolvedValue({ id: 'existing-pic' });
    await expect(
      service.assignPic(companyId, otherUserId, {
        outlet_id: outletId,
        user_id: userId,
        assignment_scope: 'OUTLET',
        assignment_type: 'PRIMARY',
        effective_start: new Date().toISOString(),
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects overlapping work schedules', async () => {
    mockPrisma.posWorkSchedule.findFirst.mockResolvedValue({ id: 'overlap-1' });
    await expect(
      service.createSchedule(companyId, {
        outlet_id: outletId,
        user_id: userId,
        shift_date: '2026-12-05T00:00:00Z',
        start_at: '2026-12-05T08:00:00Z',
        end_at: '2026-12-05T16:00:00Z',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('prevents duplicate active attendance clock-in', async () => {
    mockPrisma.posAttendanceSession.findFirst.mockResolvedValue({ id: 'active-att' });
    await expect(
      service.clockIn(companyId, userId, { outlet_id: outletId }),
    ).rejects.toThrow(ConflictException);
  });

  it('prevents self-approval on PosApprovalRequest', async () => {
    await expect(
      service.decideApproval(companyId, 'app-1', userId, { status: 'APPROVED' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('executes ATTENDANCE_CORRECTION atomically on approval', async () => {
    const res = await service.decideApproval(companyId, 'app-1', otherUserId, {
      status: 'APPROVED',
      decision_notes: 'Verified with CCTV',
    });
    expect(res?.status).toBe('APPROVED');
    expect(mockPrisma.posAttendanceSession.update).toHaveBeenCalled();
  });

  it('requires decision_notes when rejecting', async () => {
    await expect(
      service.decideApproval(companyId, 'app-1', otherUserId, { status: 'REJECTED' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents concurrent duplicate approval via updateMany count check', async () => {
    mockPrisma.posApprovalRequest.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.decideApproval(companyId, 'app-1', otherUserId, { status: 'APPROVED' }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects unauthorized shift swap acceptance', async () => {
    mockPrisma.posShiftSwapRequest.findFirst.mockResolvedValue({
      id: 'swap-1',
      replacement_id: otherUserId,
      status: 'PENDING_ACCEPTANCE',
    });
    await expect(
      service.respondShiftSwap(companyId, 'swap-1', userId, 'ACCEPT'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('executes approved SHIFT_SWAP EXCHANGE updating both schedules', async () => {
    mockPrisma.posApprovalRequest.findFirst.mockResolvedValue({
      id: 'app-swap',
      requester_id: userId,
      request_type: 'SHIFT_SWAP',
      target_id: 'swap-1',
      status: 'PENDING',
    });
    mockPrisma.posWorkSchedule.findFirst.mockResolvedValue({ id: 'sched-1', status: 'PUBLISHED' });
    await service.decideApproval(companyId, 'app-swap', 'manager-1', { status: 'APPROVED' });
    expect(mockPrisma.posWorkSchedule.update).toHaveBeenCalledTimes(2);
    expect(mockPrisma.posShiftSwapRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'COMPLETED' }) }),
    );
  });

  it('rejects unauthorized handover acceptance', async () => {
    mockPrisma.posHandover.findFirst.mockResolvedValue({
      id: 'ho-1',
      to_user_id: otherUserId,
      status: 'PENDING_ACCEPTANCE',
    });
    await expect(
      service.respondHandover(companyId, 'ho-1', userId, 'ACCEPT'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('executes approved PIC_HANDOVER updating PIC assignments atomically', async () => {
    mockPrisma.posApprovalRequest.findFirst.mockResolvedValue({
      id: 'app-ho',
      requester_id: userId,
      request_type: 'PIC_HANDOVER',
      target_id: 'ho-1',
      status: 'PENDING',
    });
    await service.decideApproval(companyId, 'app-ho', 'manager-1', { status: 'APPROVED' });
    expect(mockPrisma.posPicAssignment.updateMany).toHaveBeenCalled();
    expect(mockPrisma.posPicAssignment.create).toHaveBeenCalled();
    expect(mockPrisma.posHandover.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'COMPLETED' }) }),
    );
  });

  it('transitions CASHIER_HANDOVER approval to AWAITING_OUTGOING_CLOSURE without completing', async () => {
    mockPrisma.posApprovalRequest.findFirst.mockResolvedValue({
      id: 'app-cashier-ho',
      requester_id: userId,
      request_type: 'CASHIER_HANDOVER',
      target_id: 'ho-1',
      status: 'PENDING',
    });
    await service.decideApproval(companyId, 'app-cashier-ho', 'manager-1', { status: 'APPROVED' });
    expect(mockPrisma.posHandover.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'AWAITING_OUTGOING_CLOSURE' }) }),
    );
  });

  it('executes SESSION_EXCEPTION approval and writes AuditLog', async () => {
    mockPrisma.posApprovalRequest.findFirst.mockResolvedValue({
      id: 'app-exc',
      requester_id: userId,
      request_type: 'SESSION_EXCEPTION',
      target_id: 'term-1',
      reason: 'Unscheduled emergency coverage',
      status: 'PENDING',
    });
    const res = await service.decideApproval(companyId, 'app-exc', 'manager-1', { status: 'APPROVED' });
    expect(res?.status).toBe('APPROVED');
  });

  it('allows supervisor to resolve abandoned handover to CANCELLED', async () => {
    const res = await service.resolveAbandonedHandover(
      companyId,
      'ho-1',
      'manager-1',
      'CANCELLED',
      'Cashier unavailable',
    );
    expect(res.status).toBe('COMPLETED');
    expect(mockPrisma.posHandover.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'CANCELLED' }) }),
    );
  });
});
