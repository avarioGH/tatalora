import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  ClockInDto,
  CreateHandoverDto,
  CreatePicAssignmentDto,
  CreateShiftTemplateDto,
  CreateWorkScheduleDto,
  DecideApprovalDto,
} from './dto/pos-workforce.dto';

const PIC_PRECEDENCE = ['TEMPORARY', 'ACTING', 'PRIMARY', 'BACKUP'];

@Injectable()
export class PosWorkforceService {
  constructor(private prisma: PrismaService) {}

  // ==================== PIC MANAGEMENT ====================
  async assignPic(
    companyId: string,
    assignedBy: string,
    dto: CreatePicAssignmentDto,
  ) {
    const outlet = await this.prisma.posOutlet.findFirst({
      where: { id: dto.outlet_id, company_id: companyId, deleted_at: null },
    });
    if (!outlet) throw new NotFoundException('Outlet not found.');

    const emp = await this.prisma.posOutletEmployee.findFirst({
      where: {
        company_id: companyId,
        outlet_id: dto.outlet_id,
        user_id: dto.user_id,
        status: true,
      },
    });
    if (!emp) {
      throw new BadRequestException(
        'Employee is not actively assigned to this outlet.',
      );
    }

    const start = new Date(dto.effective_start);
    const end = dto.effective_end ? new Date(dto.effective_end) : null;
    if (end && end <= start) {
      throw new BadRequestException('effective_end must be after effective_start.');
    }

    if (dto.assignment_type === 'PRIMARY') {
      const conflict = await this.prisma.posPicAssignment.findFirst({
        where: {
          company_id: companyId,
          outlet_id: dto.outlet_id,
          assignment_scope: dto.assignment_scope,
          assignment_type: 'PRIMARY',
          status: 'ACTIVE',
          OR: [{ effective_end: null }, { effective_end: { gt: start } }],
        },
      });
      if (conflict) {
        throw new ConflictException(
          'An active PRIMARY PIC already exists for this scope and period.',
        );
      }
    }

    return this.prisma.posPicAssignment.create({
      data: {
        company_id: companyId,
        outlet_id: dto.outlet_id,
        terminal_id: dto.terminal_id,
        user_id: dto.user_id,
        assignment_scope: dto.assignment_scope,
        assignment_type: dto.assignment_type,
        effective_start: start,
        effective_end: end,
        responsibilities: dto.responsibilities ?? [],
        assigned_by: assignedBy,
        notes: dto.notes,
      },
    });
  }

  async resolveActivePic(companyId: string, outletId: string, at = new Date()) {
    const active = await this.prisma.posPicAssignment.findMany({
      where: {
        company_id: companyId,
        outlet_id: outletId,
        status: 'ACTIVE',
        effective_start: { lte: at },
        OR: [{ effective_end: null }, { effective_end: { gt: at } }],
      },
    });

    if (!active.length) return { status: 'NO_ACTIVE_PIC', pic: null };

    active.sort(
      (a, b) =>
        PIC_PRECEDENCE.indexOf(a.assignment_type) -
        PIC_PRECEDENCE.indexOf(b.assignment_type),
    );
    return { status: 'PIC_ASSIGNED', pic: active[0] };
  }

  async listPicAssignments(companyId: string, outletId?: string) {
    return this.prisma.posPicAssignment.findMany({
      where: {
        company_id: companyId,
        ...(outletId ? { outlet_id: outletId } : {}),
      },
      orderBy: { effective_start: 'desc' },
    });
  }

  async cancelPicAssignment(companyId: string, id: string) {
    const existing = await this.prisma.posPicAssignment.findFirst({
      where: { id, company_id: companyId },
    });
    if (!existing) throw new NotFoundException('PIC assignment not found.');
    return this.prisma.posPicAssignment.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }

  // ==================== SCHEDULING ====================
  async createShiftTemplate(companyId: string, dto: CreateShiftTemplateDto) {
    return this.prisma.posWorkShiftTemplate.create({
      data: {
        company_id: companyId,
        outlet_id: dto.outlet_id,
        name: dto.name,
        start_time: dto.start_time,
        end_time: dto.end_time,
        break_minutes: dto.break_minutes ?? 0,
        is_overnight: dto.is_overnight ?? false,
        color: dto.color ?? '#4f46e5',
      },
    });
  }

  async listShiftTemplates(companyId: string) {
    return this.prisma.posWorkShiftTemplate.findMany({
      where: { company_id: companyId, status: true },
      orderBy: { start_time: 'asc' },
    });
  }

  async updateShiftTemplate(
    companyId: string,
    id: string,
    dto: {
      name?: string;
      start_time?: string;
      end_time?: string;
      break_minutes?: number;
      is_overnight?: boolean;
      color?: string;
      status?: boolean;
    },
  ) {
    const existing = await this.prisma.posWorkShiftTemplate.findFirst({
      where: { id, company_id: companyId },
    });
    if (!existing) throw new NotFoundException('Shift template not found.');
    return this.prisma.posWorkShiftTemplate.update({
      where: { id },
      data: dto,
    });
  }

  async createSchedule(companyId: string, dto: CreateWorkScheduleDto) {
    const startAt = new Date(dto.start_at);
    const endAt = new Date(dto.end_at);
    if (endAt <= startAt) {
      throw new BadRequestException('end_at must be after start_at.');
    }

    // Detect overlapping schedules across any outlet for this employee
    const overlap = await this.prisma.posWorkSchedule.findFirst({
      where: {
        company_id: companyId,
        user_id: dto.user_id,
        status: { in: ['DRAFT', 'PUBLISHED'] },
        start_at: { lt: endAt },
        end_at: { gt: startAt },
      },
    });
    if (overlap) {
      throw new ConflictException(
        'Employee already has an overlapping schedule in this time range.',
      );
    }

    return this.prisma.posWorkSchedule.create({
      data: {
        company_id: companyId,
        outlet_id: dto.outlet_id,
        user_id: dto.user_id,
        template_id: dto.template_id,
        shift_date: new Date(dto.shift_date),
        start_at: startAt,
        end_at: endAt,
        notes: dto.notes,
      },
    });
  }

  async listSchedules(companyId: string, outletId?: string) {
    return this.prisma.posWorkSchedule.findMany({
      where: {
        company_id: companyId,
        ...(outletId ? { outlet_id: outletId } : {}),
      },
      orderBy: { start_at: 'asc' },
    });
  }

  async publishSchedule(companyId: string, scheduleId: string, userId: string) {
    const sched = await this.prisma.posWorkSchedule.findFirst({
      where: { id: scheduleId, company_id: companyId },
    });
    if (!sched) throw new NotFoundException('Schedule not found.');

    return this.prisma.posWorkSchedule.update({
      where: { id: scheduleId },
      data: {
        status: 'PUBLISHED',
        published_by: userId,
        published_at: new Date(),
      },
    });
  }

  async cancelSchedule(companyId: string, scheduleId: string) {
    const sched = await this.prisma.posWorkSchedule.findFirst({
      where: { id: scheduleId, company_id: companyId },
    });
    if (!sched) throw new NotFoundException('Schedule not found.');
    return this.prisma.posWorkSchedule.update({
      where: { id: scheduleId },
      data: { status: 'CANCELLED' },
    });
  }

  async getMySchedules(companyId: string, userId: string) {
    return this.prisma.posWorkSchedule.findMany({
      where: { company_id: companyId, user_id: userId, status: 'PUBLISHED' },
      orderBy: { start_at: 'asc' },
    });
  }

  // ==================== ATTENDANCE ====================
  async clockIn(companyId: string, userId: string, dto: ClockInDto) {
    const active = await this.prisma.posAttendanceSession.findFirst({
      where: {
        company_id: companyId,
        user_id: userId,
        status: { in: ['CLOCKED_IN', 'ON_BREAK'] },
      },
    });
    if (active) {
      throw new ConflictException('Employee already has an active attendance session.');
    }

    return this.prisma.posAttendanceSession.create({
      data: {
        company_id: companyId,
        outlet_id: dto.outlet_id,
        user_id: userId,
        schedule_id: dto.schedule_id,
        notes: dto.notes,
      },
    });
  }

  async clockOut(companyId: string, userId: string) {
    const active = await this.prisma.posAttendanceSession.findFirst({
      where: {
        company_id: companyId,
        user_id: userId,
        status: { in: ['CLOCKED_IN', 'ON_BREAK'] },
      },
    });
    if (!active) {
      throw new BadRequestException('No active attendance session found.');
    }
    if (active.status === 'ON_BREAK') {
      throw new BadRequestException('Please end your active break before clocking out.');
    }

    return this.prisma.posAttendanceSession.update({
      where: { id: active.id },
      data: {
        clock_out_at: new Date(),
        status: 'CLOCKED_OUT',
      },
    });
  }

  async startBreak(companyId: string, userId: string) {
    const active = await this.prisma.posAttendanceSession.findFirst({
      where: { company_id: companyId, user_id: userId, status: 'CLOCKED_IN' },
    });
    if (!active) {
      throw new BadRequestException('No clocked-in session available to start break.');
    }
    return this.prisma.posAttendanceSession.update({
      where: { id: active.id },
      data: { break_start_at: new Date(), status: 'ON_BREAK' },
    });
  }

  async endBreak(companyId: string, userId: string) {
    const active = await this.prisma.posAttendanceSession.findFirst({
      where: { company_id: companyId, user_id: userId, status: 'ON_BREAK' },
    });
    if (!active) {
      throw new BadRequestException('No active break found to end.');
    }
    return this.prisma.posAttendanceSession.update({
      where: { id: active.id },
      data: { break_end_at: new Date(), status: 'CLOCKED_IN' },
    });
  }

  async requestAttendanceCorrection(
    companyId: string,
    userId: string,
    dto: {
      attendance_id: string;
      reason: string;
      requested_clock_in?: string;
      requested_clock_out?: string;
    },
  ) {
    const att = await this.prisma.posAttendanceSession.findFirst({
      where: { id: dto.attendance_id, company_id: companyId },
    });
    if (!att) throw new NotFoundException('Attendance session not found.');
    return this.prisma.posApprovalRequest.create({
      data: {
        company_id: companyId,
        outlet_id: att.outlet_id,
        request_type: 'ATTENDANCE_CORRECTION',
        target_id: att.id,
        requester_id: userId,
        reason: dto.reason,
        payload: {
          requested_clock_in: dto.requested_clock_in,
          requested_clock_out: dto.requested_clock_out,
        },
      },
    });
  }

  async listAttendance(companyId: string, outletId?: string) {
    return this.prisma.posAttendanceSession.findMany({
      where: {
        company_id: companyId,
        ...(outletId ? { outlet_id: outletId } : {}),
      },
      orderBy: { clock_in_at: 'desc' },
      take: 50,
    });
  }

  // ==================== HANDOVER & APPROVALS ====================
  async listHandovers(companyId: string, outletId?: string) {
    return this.prisma.posHandover.findMany({
      where: { company_id: companyId, ...(outletId ? { outlet_id: outletId } : {}) },
      orderBy: { created_at: 'desc' },
    });
  }

  async requestHandover(
    companyId: string,
    fromUserId: string,
    dto: CreateHandoverDto,
  ) {
    if (fromUserId === dto.to_user_id) {
      throw new BadRequestException('Cannot hand over to yourself.');
    }
    const incoming = await this.prisma.posOutletEmployee.findFirst({
      where: {
        company_id: companyId,
        outlet_id: dto.outlet_id,
        user_id: dto.to_user_id,
        status: true,
      },
    });
    if (!incoming) {
      throw new BadRequestException('Incoming employee is not authorized for this outlet.');
    }

    if (dto.handover_type === 'PIC') {
      const activePic = await this.prisma.posPicAssignment.findFirst({
        where: {
          company_id: companyId,
          outlet_id: dto.outlet_id,
          user_id: fromUserId,
          status: 'ACTIVE',
        },
      });
      if (!activePic) {
        throw new ForbiddenException('Outgoing user does not hold an active PIC assignment.');
      }
    }

    return this.prisma.posHandover.create({
      data: {
        company_id: companyId,
        outlet_id: dto.outlet_id,
        handover_type: dto.handover_type,
        from_user_id: fromUserId,
        to_user_id: dto.to_user_id,
        reason: dto.reason,
        notes: dto.notes,
        status: 'PENDING_ACCEPTANCE',
      },
    });
  }

  async respondHandover(
    companyId: string,
    handoverId: string,
    userId: string,
    decision: 'ACCEPT' | 'REJECT',
  ) {
    return this.prisma.$transaction(async (tx) => {
      const handover = await tx.posHandover.findFirst({
        where: { id: handoverId, company_id: companyId },
      });
      if (!handover) throw new NotFoundException('Handover request not found.');
      if (handover.to_user_id !== userId) {
        throw new ForbiddenException('Only the designated incoming employee can respond.');
      }
      if (handover.status !== 'PENDING_ACCEPTANCE') {
        throw new ConflictException(`Handover is already ${handover.status}.`);
      }

      if (decision === 'REJECT') {
        return tx.posHandover.update({
          where: { id: handoverId },
          data: { status: 'REJECTED' },
        });
      }

      await tx.posApprovalRequest.create({
        data: {
          company_id: companyId,
          outlet_id: handover.outlet_id,
          request_type: handover.handover_type === 'PIC' ? 'PIC_HANDOVER' : 'CASHIER_HANDOVER',
          target_id: handover.id,
          requester_id: handover.from_user_id,
          reason: handover.reason || 'Operational handover',
        },
      });

      return tx.posHandover.update({
        where: { id: handoverId },
        data: { status: 'PENDING_APPROVAL' },
      });
    });
  }

  async cancelHandover(companyId: string, handoverId: string, userId: string) {
    const handover = await this.prisma.posHandover.findFirst({
      where: { id: handoverId, company_id: companyId },
    });
    if (!handover) throw new NotFoundException('Handover request not found.');
    if (handover.from_user_id !== userId) {
      throw new ForbiddenException('Only the requester can cancel this handover.');
    }
    if (!['PENDING_ACCEPTANCE', 'PENDING_APPROVAL'].includes(handover.status)) {
      throw new ConflictException(`Cannot cancel handover in status ${handover.status}.`);
    }
    return this.prisma.posHandover.update({
      where: { id: handoverId },
      data: { status: 'CANCELLED' },
    });
  }

  async resolveAbandonedHandover(
    companyId: string,
    handoverId: string,
    supervisorId: string,
    resolution: 'CANCELLED' | 'EXPIRED',
    notes?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const handover = await tx.posHandover.findFirst({
        where: { id: handoverId, company_id: companyId },
      });
      if (!handover) throw new NotFoundException('Handover request not found.');
      if (['COMPLETED', 'REJECTED', 'CANCELLED', 'EXPIRED'].includes(handover.status)) {
        throw new ConflictException(`Handover is already in terminal status ${handover.status}.`);
      }

      const updated = await tx.posHandover.update({
        where: { id: handoverId },
        data: { status: resolution, notes: notes ?? handover.notes },
      });

      await tx.auditLog.create({
        data: {
          company_id: companyId,
          user_id: supervisorId,
          action: 'RESOLVE_ABANDONED_HANDOVER',
          entity: 'PosHandover',
          entity_id: handoverId,
          after_data: { resolution, notes },
        },
      });

      return updated;
    });
  }

  async listApprovals(companyId: string) {
    return this.prisma.posApprovalRequest.findMany({
      where: { company_id: companyId },
      orderBy: { created_at: 'desc' },
    });
  }

  async decideApproval(
    companyId: string,
    approvalId: string,
    approverId: string,
    dto: DecideApprovalDto,
  ) {
    if (dto.status === 'REJECTED' && !dto.decision_notes?.trim()) {
      throw new BadRequestException('Rejection reason (decision_notes) is required.');
    }

    return this.prisma.$transaction(async (tx) => {
      const req = await tx.posApprovalRequest.findFirst({
        where: { id: approvalId, company_id: companyId },
      });
      if (!req) throw new NotFoundException('Approval request not found.');
      if (req.status !== 'PENDING') {
        throw new ConflictException(`Approval request is already ${req.status}.`);
      }
      if (req.requester_id === approverId) {
        throw new ForbiddenException('Self-approval is not permitted.');
      }

      // Conditional atomic transition to prevent concurrent duplicate execution
      const claimed = await tx.posApprovalRequest.updateMany({
        where: { id: approvalId, company_id: companyId, status: 'PENDING' },
        data: {
          status: dto.status,
          approver_id: approverId,
          decision_notes: dto.decision_notes,
          decided_at: new Date(),
        },
      });
      if (claimed.count === 0) {
        throw new ConflictException('Approval request was already decided concurrently.');
      }

      if (dto.status === 'APPROVED') {
        if (req.request_type === 'ATTENDANCE_CORRECTION') {
          const att = await tx.posAttendanceSession.findFirst({
            where: { id: req.target_id, company_id: companyId },
          });
          if (!att) {
            throw new NotFoundException('Target attendance session not found.');
          }
          const payload = (req.payload || {}) as {
            requested_clock_in?: string;
            requested_clock_out?: string;
          };
          const newIn = payload.requested_clock_in
            ? new Date(payload.requested_clock_in)
            : att.clock_in_at;
          const newOut = payload.requested_clock_out
            ? new Date(payload.requested_clock_out)
            : att.clock_out_at;

          if (newOut && newOut <= newIn) {
            throw new BadRequestException(
              'Corrected clock_out_at must be after clock_in_at.',
            );
          }

          await tx.posAttendanceSession.update({
            where: { id: att.id },
            data: {
              clock_in_at: newIn,
              clock_out_at: newOut,
            },
          });
        } else if (req.request_type === 'SHIFT_SWAP') {
          const swap = await tx.posShiftSwapRequest.findFirst({
            where: { id: req.target_id, company_id: companyId, status: 'PENDING_APPROVAL' },
          });
          if (!swap) {
            throw new NotFoundException('Pending shift swap request not found.');
          }
          const srcSched = await tx.posWorkSchedule.findFirst({
            where: { id: swap.source_schedule_id, company_id: companyId, status: 'PUBLISHED' },
          });
          if (!srcSched) {
            throw new NotFoundException('Source published schedule not found.');
          }

          if (swap.swap_type === 'EXCHANGE') {
            if (!swap.target_schedule_id) {
              throw new BadRequestException('target_schedule_id is required for EXCHANGE.');
            }
            const tgtSched = await tx.posWorkSchedule.findFirst({
              where: { id: swap.target_schedule_id, company_id: companyId, status: 'PUBLISHED' },
            });
            if (!tgtSched) {
              throw new NotFoundException('Target published schedule not found.');
            }
            await tx.posWorkSchedule.update({
              where: { id: srcSched.id },
              data: { user_id: swap.replacement_id },
            });
            await tx.posWorkSchedule.update({
              where: { id: tgtSched.id },
              data: { user_id: swap.requester_id },
            });
          } else {
            await tx.posWorkSchedule.update({
              where: { id: srcSched.id },
              data: { user_id: swap.replacement_id },
            });
          }

          await tx.posShiftSwapRequest.update({
            where: { id: swap.id },
            data: { status: 'COMPLETED', completed_at: new Date() },
          });
        } else if (req.request_type === 'LEAVE_REQUEST') {
          await tx.posLeaveRequest.update({
            where: { id: req.target_id },
            data: { status: 'APPROVED' },
          });
        } else if (req.request_type === 'PIC_HANDOVER') {
          const handover = await tx.posHandover.findFirst({
            where: { id: req.target_id, company_id: companyId, status: 'PENDING_APPROVAL' },
          });
          if (!handover) throw new NotFoundException('Pending PIC handover not found.');

          await tx.posPicAssignment.updateMany({
            where: {
              company_id: companyId,
              outlet_id: handover.outlet_id,
              user_id: handover.from_user_id,
              status: 'ACTIVE',
            },
            data: { status: 'EXPIRED', effective_end: new Date() },
          });

          await tx.posPicAssignment.create({
            data: {
              company_id: companyId,
              outlet_id: handover.outlet_id,
              user_id: handover.to_user_id,
              assignment_scope: 'OUTLET',
              assignment_type: 'PRIMARY',
              effective_start: new Date(),
              assigned_by: approverId,
              notes: `Handover from ${handover.from_user_id}`,
            },
          });

          await tx.posHandover.update({
            where: { id: handover.id },
            data: { status: 'COMPLETED', approved_by: approverId, completed_at: new Date() },
          });
        } else if (req.request_type === 'CASHIER_HANDOVER') {
          await tx.posHandover.update({
            where: { id: req.target_id },
            data: { status: 'AWAITING_OUTGOING_CLOSURE', approved_by: approverId },
          });
        } else if (req.request_type === 'SESSION_EXCEPTION') {
          await tx.auditLog.create({
            data: {
              company_id: companyId,
              user_id: approverId,
              action: 'APPROVE_SESSION_EXCEPTION',
              entity: 'PosShift',
              entity_id: req.target_id,
              after_data: { reason: req.reason, payload: req.payload },
            },
          });
        } else {
          throw new BadRequestException(
            `Unsupported approval execution type: ${req.request_type}`,
          );
        }
      } else if (dto.status === 'REJECTED') {
        if (req.request_type === 'SHIFT_SWAP') {
          await tx.posShiftSwapRequest.update({
            where: { id: req.target_id },
            data: { status: 'REJECTED' },
          });
        } else if (req.request_type === 'LEAVE_REQUEST') {
          await tx.posLeaveRequest.update({
            where: { id: req.target_id },
            data: { status: 'REJECTED' },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          company_id: companyId,
          user_id: approverId,
          action: dto.status === 'APPROVED' ? 'APPROVE' : 'REJECT',
          entity: 'PosApprovalRequest',
          entity_id: approvalId,
          after_data: {
            request_type: req.request_type,
            target_id: req.target_id,
            decision_notes: dto.decision_notes,
          },
        },
      });

      return tx.posApprovalRequest.findUnique({ where: { id: approvalId } });
    });
  }

  async cancelApproval(companyId: string, approvalId: string, userId: string) {
    const req = await this.prisma.posApprovalRequest.findFirst({
      where: { id: approvalId, company_id: companyId },
    });
    if (!req) throw new NotFoundException('Approval request not found.');
    if (req.requester_id !== userId) {
      throw new ForbiddenException('Only the requester can cancel this request.');
    }
    if (req.status !== 'PENDING') {
      throw new ConflictException(`Cannot cancel request in status ${req.status}.`);
    }
    return this.prisma.posApprovalRequest.update({
      where: { id: approvalId },
      data: { status: 'CANCELLED' },
    });
  }

  // ==================== D2: AVAILABILITY, LEAVE & SHIFT SWAP ====================
  async setAvailability(
    companyId: string,
    userId: string,
    dto: {
      day_of_week?: number;
      specific_date?: string;
      start_time: string;
      end_time: string;
      availability_type: string;
      notes?: string;
    },
  ) {
    return this.prisma.posEmployeeAvailability.create({
      data: {
        company_id: companyId,
        user_id: userId,
        day_of_week: dto.day_of_week,
        specific_date: dto.specific_date ? new Date(dto.specific_date) : null,
        start_time: dto.start_time,
        end_time: dto.end_time,
        availability_type: dto.availability_type,
        notes: dto.notes,
      },
    });
  }

  async listAvailability(companyId: string, userId?: string) {
    return this.prisma.posEmployeeAvailability.findMany({
      where: { company_id: companyId, ...(userId ? { user_id: userId } : {}) },
      orderBy: { created_at: 'desc' },
    });
  }

  async requestLeave(
    companyId: string,
    userId: string,
    dto: {
      outlet_id?: string;
      leave_type: string;
      start_at: string;
      end_at: string;
      is_full_day?: boolean;
      reason: string;
    },
  ) {
    const startAt = new Date(dto.start_at);
    const endAt = new Date(dto.end_at);
    if (endAt <= startAt) {
      throw new BadRequestException('Leave end_at must be after start_at.');
    }

    return this.prisma.$transaction(async (tx) => {
      const leave = await tx.posLeaveRequest.create({
        data: {
          company_id: companyId,
          outlet_id: dto.outlet_id,
          user_id: userId,
          leave_type: dto.leave_type,
          start_at: startAt,
          end_at: endAt,
          is_full_day: dto.is_full_day ?? true,
          reason: dto.reason,
        },
      });
      const approval = await tx.posApprovalRequest.create({
        data: {
          company_id: companyId,
          outlet_id: dto.outlet_id,
          request_type: 'LEAVE_REQUEST',
          target_id: leave.id,
          requester_id: userId,
          reason: dto.reason,
        },
      });
      return tx.posLeaveRequest.update({
        where: { id: leave.id },
        data: { approval_id: approval.id },
      });
    });
  }

  async listLeaves(companyId: string, userId?: string) {
    return this.prisma.posLeaveRequest.findMany({
      where: { company_id: companyId, ...(userId ? { user_id: userId } : {}) },
      orderBy: { start_at: 'desc' },
    });
  }

  async requestShiftSwap(
    companyId: string,
    requesterId: string,
    dto: {
      outlet_id: string;
      replacement_id: string;
      source_schedule_id: string;
      target_schedule_id?: string;
      swap_type: 'EXCHANGE' | 'COVER';
      reason: string;
    },
  ) {
    if (requesterId === dto.replacement_id) {
      throw new BadRequestException('Cannot swap shift with yourself.');
    }
    const src = await this.prisma.posWorkSchedule.findFirst({
      where: {
        id: dto.source_schedule_id,
        company_id: companyId,
        user_id: requesterId,
        status: 'PUBLISHED',
      },
    });
    if (!src) {
      throw new NotFoundException('Published source schedule not found for requester.');
    }
    const rep = await this.prisma.posOutletEmployee.findFirst({
      where: {
        company_id: companyId,
        outlet_id: dto.outlet_id,
        user_id: dto.replacement_id,
        status: true,
      },
    });
    if (!rep) {
      throw new BadRequestException('Replacement employee is not authorized for this outlet.');
    }

    return this.prisma.posShiftSwapRequest.create({
      data: {
        company_id: companyId,
        outlet_id: dto.outlet_id,
        requester_id: requesterId,
        replacement_id: dto.replacement_id,
        source_schedule_id: dto.source_schedule_id,
        target_schedule_id: dto.target_schedule_id,
        swap_type: dto.swap_type,
        reason: dto.reason,
        status: 'PENDING_ACCEPTANCE',
      },
    });
  }

  async respondShiftSwap(
    companyId: string,
    swapId: string,
    userId: string,
    decision: 'ACCEPT' | 'REJECT',
  ) {
    return this.prisma.$transaction(async (tx) => {
      const swap = await tx.posShiftSwapRequest.findFirst({
        where: { id: swapId, company_id: companyId },
      });
      if (!swap) throw new NotFoundException('Shift swap request not found.');
      if (swap.replacement_id !== userId) {
        throw new ForbiddenException('Only the designated replacement can respond.');
      }
      if (swap.status !== 'PENDING_ACCEPTANCE') {
        throw new ConflictException(`Shift swap is already ${swap.status}.`);
      }

      if (decision === 'REJECT') {
        return tx.posShiftSwapRequest.update({
          where: { id: swapId },
          data: { status: 'REJECTED' },
        });
      }

      const approval = await tx.posApprovalRequest.create({
        data: {
          company_id: companyId,
          outlet_id: swap.outlet_id,
          request_type: 'SHIFT_SWAP',
          target_id: swap.id,
          requester_id: swap.requester_id,
          reason: swap.reason,
        },
      });

      return tx.posShiftSwapRequest.update({
        where: { id: swapId },
        data: { status: 'PENDING_APPROVAL', approval_id: approval.id },
      });
    });
  }

  async listShiftSwaps(companyId: string, outletId?: string) {
    return this.prisma.posShiftSwapRequest.findMany({
      where: { company_id: companyId, ...(outletId ? { outlet_id: outletId } : {}) },
      orderBy: { created_at: 'desc' },
    });
  }

  async requestSessionException(
    companyId: string,
    userId: string,
    dto: {
      outlet_id: string;
      target_id: string;
      blocker_code: 'ATTENDANCE_REQUIRED' | 'PIC_REQUIRED';
      reason: string;
      expires_in_minutes?: number;
    },
  ) {
    const expiresAt = new Date(
      Date.now() + Math.min(480, Math.max(5, dto.expires_in_minutes ?? 120)) * 60000,
    );
    return this.prisma.posApprovalRequest.create({
      data: {
        company_id: companyId,
        outlet_id: dto.outlet_id,
        request_type: 'SESSION_EXCEPTION',
        target_id: dto.target_id,
        requester_id: userId,
        reason: dto.reason,
        payload: {
          blocker_code: dto.blocker_code,
          expires_at: expiresAt.toISOString(),
        },
      },
    });
  }
}
