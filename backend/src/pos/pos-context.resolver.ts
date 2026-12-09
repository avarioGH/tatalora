import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PosFoundationService } from './pos-foundation.service';
import { PosWorkforceService } from './pos-workforce.service';

export interface ResolvedPosContext {
  companyId: string;
  cashierId: string;
  outlet: {
    id: string;
    code: string;
    name: string;
    warehouseId: string;
    timezone: string;
  };
  terminal: {
    id: string;
    code: string;
    name: string;
    sessionPolicy: string;
    warehouseId: string;
  };
  employeeAssignment: {
    id: string;
    roleName: string;
    isPic: boolean;
  };
  effectiveSettings: Record<string, { value: unknown; scope: string }>;
  paymentMappings: Array<{
    paymentMethod: string;
    cashAccountId: string;
    isEnabled: boolean;
  }>;
  activePicId: string | null;
  activeAttendanceId: string | null;
  activeShiftId: string | null;
}

@Injectable()
export class PosContextResolver {
  constructor(
    private prisma: PrismaService,
    private foundationService: PosFoundationService,
    private workforceService: PosWorkforceService,
  ) {}

  async resolveContext(
    companyId: string,
    cashierId: string,
    outletId: string,
    terminalId: string,
  ): Promise<ResolvedPosContext> {
    const outlet = await this.prisma.posOutlet.findFirst({
      where: { id: outletId, company_id: companyId, deleted_at: null },
    });
    if (!outlet) {
      throw new NotFoundException('Outlet not found or unauthorized for this company.');
    }
    if (!outlet.status) {
      throw new BadRequestException('OUTLET_INACTIVE: Selected outlet is inactive.');
    }

    const terminal = await this.prisma.posTerminal.findFirst({
      where: { id: terminalId, company_id: companyId, deleted_at: null },
    });
    if (!terminal || terminal.outlet_id !== outlet.id) {
      throw new NotFoundException(
        'TERMINAL_NOT_FOUND: Terminal not found or does not belong to selected outlet.',
      );
    }
    if (!terminal.status) {
      throw new BadRequestException('TERMINAL_INACTIVE: Selected terminal is inactive.');
    }

    const assignment = await this.prisma.posOutletEmployee.findFirst({
      where: {
        company_id: companyId,
        outlet_id: outlet.id,
        user_id: cashierId,
        status: true,
      },
    });
    if (!assignment) {
      throw new ForbiddenException(
        'OUTLET_ACCESS_DENIED: Cashier is not authorized for this outlet.',
      );
    }

    const effectiveWarehouseId = terminal.warehouse_id || outlet.warehouse_id;
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: effectiveWarehouseId, company_id: companyId },
    });
    if (!warehouse) {
      throw new BadRequestException(
        'WAREHOUSE_INVALID: Assigned warehouse not found for this company.',
      );
    }

    const [effectiveSettings, mappings, picRes, activeAttendance, activeShift] =
      await Promise.all([
        this.foundationService.getEffectiveSettings(companyId, outlet.id, terminal.id),
        this.prisma.posPaymentMapping.findMany({
          where: {
            company_id: companyId,
            is_enabled: true,
            OR: [{ outlet_id: outlet.id }, { outlet_id: null }],
          },
        }),
        this.workforceService.resolveActivePic(companyId, outlet.id),
        this.prisma.posAttendanceSession.findFirst({
          where: {
            company_id: companyId,
            outlet_id: outlet.id,
            user_id: cashierId,
            status: { in: ['CLOCKED_IN', 'ON_BREAK'] },
          },
        }),
        this.prisma.posShift.findFirst({
          where: {
            company_id: companyId,
            user_id: cashierId,
            status: 'OPEN',
          },
        }),
      ]);

    return {
      companyId,
      cashierId,
      outlet: {
        id: outlet.id,
        code: outlet.code,
        name: outlet.name,
        warehouseId: outlet.warehouse_id,
        timezone: outlet.timezone,
      },
      terminal: {
        id: terminal.id,
        code: terminal.code,
        name: terminal.name,
        sessionPolicy: terminal.session_policy,
        warehouseId: effectiveWarehouseId,
      },
      employeeAssignment: {
        id: assignment.id,
        roleName: assignment.role_name,
        isPic: assignment.is_pic,
      },
      effectiveSettings,
      paymentMappings: mappings.map((m) => ({
        paymentMethod: m.payment_method,
        cashAccountId: m.cash_account_id,
        isEnabled: m.is_enabled,
      })),
      activePicId: picRes.pic?.id ?? null,
      activeAttendanceId: activeAttendance?.id ?? null,
      activeShiftId: activeShift?.id ?? null,
    };
  }
}
