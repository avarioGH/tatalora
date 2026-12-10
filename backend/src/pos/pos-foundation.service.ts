import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  POS_POLICY_PRESETS,
  POS_POLICY_REGISTRY,
  PolicyPresetName,
  PolicyScope,
} from './pos-policy.registry';
import {
  AssignOutletEmployeeDto,
  CreateOutletDto,
  CreateTerminalDto,
  UpdateOutletDto,
  UpdateTerminalDto,
  UpsertPaymentMappingDto,
  UpsertPosSettingDto,
} from './dto/pos-foundation.dto';

@Injectable()
export class PosFoundationService {
  constructor(private prisma: PrismaService) {}

  // ==================== OUTLETS ====================
  async listOutlets(companyId: string) {
    return this.prisma.posOutlet.findMany({
      where: { company_id: companyId, deleted_at: null },
      include: {
        _count: { select: { terminals: true, employees: true } },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async createOutlet(companyId: string, dto: CreateOutletDto) {
    const wh = await this.prisma.warehouse.findFirst({
      where: { id: dto.warehouse_id, company_id: companyId },
    });
    if (!wh) {
      throw new NotFoundException('Warehouse not found or unauthorized.');
    }

    const existing = await this.prisma.posOutlet.findFirst({
      where: { company_id: companyId, code: dto.code, deleted_at: null },
    });
    if (existing) {
      throw new ConflictException(`Outlet code "${dto.code}" already exists.`);
    }

    return this.prisma.posOutlet.create({
      data: {
        company_id: companyId,
        code: dto.code,
        name: dto.name,
        address: dto.address,
        phone: dto.phone,
        email: dto.email,
        timezone: dto.timezone || 'Asia/Jakarta',
        warehouse_id: dto.warehouse_id,
        pic_user_id: dto.pic_user_id,
      },
    });
  }

  async updateOutlet(companyId: string, outletId: string, dto: UpdateOutletDto) {
    const outlet = await this.prisma.posOutlet.findFirst({
      where: { id: outletId, company_id: companyId, deleted_at: null },
    });
    if (!outlet) {
      throw new NotFoundException('Outlet not found.');
    }

    if (dto.warehouse_id) {
      const wh = await this.prisma.warehouse.findFirst({
        where: { id: dto.warehouse_id, company_id: companyId },
      });
      if (!wh) {
        throw new NotFoundException('Warehouse not found or unauthorized.');
      }
    }

    if (dto.status === false) {
      const openShifts = await this.prisma.posShift.count({
        where: { company_id: companyId, outlet_id: outletId, status: 'OPEN' },
      });
      if (openShifts > 0) {
        throw new BadRequestException(
          'Cannot deactivate outlet while open cashier shifts exist.',
        );
      }
    }

    return this.prisma.posOutlet.update({
      where: { id: outletId },
      data: dto,
    });
  }

  // ==================== TERMINALS ====================
  async listTerminals(companyId: string, outletId?: string) {
    return this.prisma.posTerminal.findMany({
      where: {
        company_id: companyId,
        deleted_at: null,
        ...(outletId ? { outlet_id: outletId } : {}),
      },
      include: { outlet: { select: { id: true, name: true, code: true } } },
      orderBy: { created_at: 'desc' },
    });
  }

  async createTerminal(companyId: string, dto: CreateTerminalDto) {
    const outlet = await this.prisma.posOutlet.findFirst({
      where: { id: dto.outlet_id, company_id: companyId, deleted_at: null },
    });
    if (!outlet) {
      throw new NotFoundException('Outlet not found or unauthorized.');
    }

    if (dto.warehouse_id) {
      const wh = await this.prisma.warehouse.findFirst({
        where: { id: dto.warehouse_id, company_id: companyId },
      });
      if (!wh) {
        throw new NotFoundException('Warehouse not found or unauthorized.');
      }
    }

    const existing = await this.prisma.posTerminal.findFirst({
      where: {
        company_id: companyId,
        outlet_id: dto.outlet_id,
        code: dto.code,
        deleted_at: null,
      },
    });
    if (existing) {
      throw new ConflictException(
        `Terminal code "${dto.code}" already exists in this outlet.`,
      );
    }

    return this.prisma.posTerminal.create({
      data: {
        company_id: companyId,
        outlet_id: dto.outlet_id,
        code: dto.code,
        name: dto.name,
        terminal_type: dto.terminal_type || 'STANDARD',
        warehouse_id: dto.warehouse_id,
        session_policy: dto.session_policy || 'SINGLE_ACTIVE',
      },
    });
  }

  async updateTerminal(
    companyId: string,
    terminalId: string,
    dto: UpdateTerminalDto,
  ) {
    const terminal = await this.prisma.posTerminal.findFirst({
      where: { id: terminalId, company_id: companyId, deleted_at: null },
    });
    if (!terminal) {
      throw new NotFoundException('Terminal not found.');
    }

    if (dto.status === false) {
      const openShifts = await this.prisma.posShift.count({
        where: {
          company_id: companyId,
          terminal_id: terminalId,
          status: 'OPEN',
        },
      });
      if (openShifts > 0) {
        throw new BadRequestException(
          'Cannot deactivate terminal while an open shift is active.',
        );
      }
    }

    return this.prisma.posTerminal.update({
      where: { id: terminalId },
      data: dto,
    });
  }

  // ==================== EMPLOYEE ACCESS ====================
  async listOutletEmployees(companyId: string, outletId: string) {
    return this.prisma.posOutletEmployee.findMany({
      where: { company_id: companyId, outlet_id: outletId },
      orderBy: { created_at: 'desc' },
    });
  }

  async assignOutletEmployee(
    companyId: string,
    outletId: string,
    dto: AssignOutletEmployeeDto,
  ) {
    const outlet = await this.prisma.posOutlet.findFirst({
      where: { id: outletId, company_id: companyId, deleted_at: null },
    });
    if (!outlet) {
      throw new NotFoundException('Outlet not found or unauthorized.');
    }

    const user = await this.prisma.user.findFirst({
      where: { id: dto.user_id, company_id: companyId },
    });
    if (!user) {
      throw new NotFoundException('Employee/User not found in this company.');
    }

    return this.prisma.posOutletEmployee.upsert({
      where: { outlet_id_user_id: { outlet_id: outletId, user_id: dto.user_id } },
      create: {
        company_id: companyId,
        outlet_id: outletId,
        user_id: dto.user_id,
        role_name: dto.role_name,
        is_pic: dto.is_pic ?? false,
        status: dto.status ?? true,
      },
      update: {
        role_name: dto.role_name,
        is_pic: dto.is_pic ?? false,
        status: dto.status ?? true,
      },
    });
  }

  // ==================== PAYMENT MAPPINGS ====================
  async listPaymentMappings(companyId: string, outletId?: string) {
    return this.prisma.posPaymentMapping.findMany({
      where: {
        company_id: companyId,
        ...(outletId ? { outlet_id: outletId } : {}),
      },
      orderBy: { payment_method: 'asc' },
    });
  }

  async upsertPaymentMapping(companyId: string, dto: UpsertPaymentMappingDto) {
    const account = await this.prisma.cashAccount.findFirst({
      where: {
        id: dto.cash_account_id,
        company_id: companyId,
        status: true,
        deleted_at: null,
      },
    });
    if (!account) {
      throw new NotFoundException(
        'CashAccount not found, inactive, or unauthorized.',
      );
    }

    const existing = await this.prisma.posPaymentMapping.findFirst({
      where: {
        company_id: companyId,
        outlet_id: dto.outlet_id ?? null,
        payment_method: dto.payment_method,
      },
    });

    if (existing) {
      return this.prisma.posPaymentMapping.update({
        where: { id: existing.id },
        data: {
          cash_account_id: dto.cash_account_id,
          display_name: dto.display_name,
          is_enabled: dto.is_enabled ?? true,
        },
      });
    }

    return this.prisma.posPaymentMapping.create({
      data: {
        company_id: companyId,
        outlet_id: dto.outlet_id ?? null,
        payment_method: dto.payment_method,
        cash_account_id: dto.cash_account_id,
        display_name: dto.display_name,
        is_enabled: dto.is_enabled ?? true,
      },
    });
  }

  // ==================== SETTINGS INHERITANCE ====================
  getPolicyDefinitions() {
    return Object.values(POS_POLICY_REGISTRY);
  }

  private validatePolicyValue(key: string, value: unknown, scope: PolicyScope) {
    const def = POS_POLICY_REGISTRY[key];
    if (!def) {
      throw new BadRequestException(`Unsupported POS policy key: "${key}".`);
    }
    if (!def.allowedScopes.includes(scope)) {
      throw new BadRequestException(
        `Policy "${key}" cannot be configured at ${scope} scope.`,
      );
    }
    if (def.dataType === 'boolean' && typeof value !== 'boolean') {
      throw new BadRequestException(`Policy "${key}" requires a boolean value.`);
    }
    if (def.dataType === 'number') {
      if (typeof value !== 'number' || Number.isNaN(value)) {
        throw new BadRequestException(`Policy "${key}" requires a numeric value.`);
      }
      if (def.min !== undefined && value < def.min) {
        throw new BadRequestException(`Policy "${key}" must be >= ${def.min}.`);
      }
      if (def.max !== undefined && value > def.max) {
        throw new BadRequestException(`Policy "${key}" must be <= ${def.max}.`);
      }
    }
    if (def.dataType === 'enum') {
      if (typeof value !== 'string' || !def.enumValues?.includes(value)) {
        throw new BadRequestException(
          `Policy "${key}" must be one of: ${def.enumValues?.join(', ')}.`,
        );
      }
    }
  }

  async getEffectiveSettings(
    companyId: string,
    outletId?: string,
    terminalId?: string,
  ) {
    const rows = await this.prisma.posSetting.findMany({
      where: {
        company_id: companyId,
        OR: [
          { outlet_id: null, terminal_id: null },
          ...(outletId ? [{ outlet_id: outletId, terminal_id: null }] : []),
          ...(terminalId ? [{ terminal_id: terminalId }] : []),
        ],
      },
    });

    const resolved: Record<
      string,
      { value: unknown; scope: string; defaultValue?: unknown; overridden?: boolean }
    > = {};

    for (const def of Object.values(POS_POLICY_REGISTRY)) {
      resolved[def.key] = {
        value: def.defaultValue,
        defaultValue: def.defaultValue,
        scope: 'DEFAULT',
        overridden: false,
      };
    }

    // Apply in precedence order: ORG -> OUTLET -> TERMINAL
    for (const r of rows.filter((x) => !x.outlet_id && !x.terminal_id)) {
      resolved[r.key] = {
        ...resolved[r.key],
        value: r.value,
        scope: 'ORGANIZATION',
        overridden: true,
      };
    }
    if (outletId) {
      for (const r of rows.filter(
        (x) => x.outlet_id === outletId && !x.terminal_id,
      )) {
        resolved[r.key] = {
          ...resolved[r.key],
          value: r.value,
          scope: 'OUTLET',
          overridden: true,
        };
      }
    }
    if (terminalId) {
      for (const r of rows.filter((x) => x.terminal_id === terminalId)) {
        resolved[r.key] = {
          ...resolved[r.key],
          value: r.value,
          scope: 'TERMINAL',
          overridden: true,
        };
      }
    }
    return resolved;
  }

  async upsertSetting(
    companyId: string,
    userId: string,
    dto: UpsertPosSettingDto,
  ) {
    const scope: PolicyScope = dto.terminal_id
      ? 'TERMINAL'
      : dto.outlet_id
        ? 'OUTLET'
        : 'ORGANIZATION';
    this.validatePolicyValue(dto.key, dto.value, scope);

    const existing = await this.prisma.posSetting.findFirst({
      where: {
        company_id: companyId,
        outlet_id: dto.outlet_id ?? null,
        terminal_id: dto.terminal_id ?? null,
        key: dto.key,
      },
    });

    if (existing) {
      return this.prisma.posSetting.update({
        where: { id: existing.id },
        data: { value: dto.value as any, updated_by: userId },
      });
    }

    return this.prisma.posSetting.create({
      data: {
        company_id: companyId,
        outlet_id: dto.outlet_id ?? null,
        terminal_id: dto.terminal_id ?? null,
        key: dto.key,
        value: dto.value as any,
        updated_by: userId,
      },
    });
  }

  async resetSetting(
    companyId: string,
    key: string,
    outletId?: string,
    terminalId?: string,
  ) {
    return this.prisma.posSetting.deleteMany({
      where: {
        company_id: companyId,
        outlet_id: outletId ?? null,
        terminal_id: terminalId ?? null,
        key,
      },
    });
  }

  async previewPreset(
    companyId: string,
    presetName: PolicyPresetName,
    outletId?: string,
  ) {
    const preset = POS_POLICY_PRESETS[presetName];
    if (!preset) {
      throw new BadRequestException(`Unknown preset: ${presetName}`);
    }
    const current = await this.getEffectiveSettings(companyId, outletId);
    return Object.entries(preset).map(([key, proposedValue]) => ({
      key,
      currentValue: current[key]?.value,
      proposedValue,
    }));
  }

  async applyPreset(
    companyId: string,
    userId: string,
    presetName: PolicyPresetName,
    outletId?: string,
  ) {
    const preset = POS_POLICY_PRESETS[presetName];
    if (!preset) {
      throw new BadRequestException(`Unknown preset: ${presetName}`);
    }
    for (const [key, value] of Object.entries(preset)) {
      await this.upsertSetting(companyId, userId, {
        outlet_id: outletId,
        key,
        value,
      });
    }
    return this.getEffectiveSettings(companyId, outletId);
  }

  // ==================== POS OVERVIEW ====================
  async getOverview(companyId: string) {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [
      activeOutlets,
      activeTerminals,
      openShifts,
      todaySalesAgg,
      recentTransactions,
    ] = await Promise.all([
      this.prisma.posOutlet.count({
        where: { company_id: companyId, status: true, deleted_at: null },
      }),
      this.prisma.posTerminal.count({
        where: { company_id: companyId, status: true, deleted_at: null },
      }),
      this.prisma.posShift.count({
        where: { company_id: companyId, status: 'OPEN' },
      }),
      this.prisma.salesOrder.aggregate({
        where: {
          company_id: companyId,
          status: 'COMPLETED',
          order_number: { startsWith: 'POS' },
          order_date: { gte: startOfDay },
        },
        _sum: { total_amount: true },
        _count: { id: true },
      }),
      this.prisma.salesOrder.findMany({
        where: {
          company_id: companyId,
          status: 'COMPLETED',
          order_number: { startsWith: 'POS' },
        },
        take: 10,
        orderBy: { order_date: 'desc' },
        select: {
          id: true,
          order_number: true,
          total_amount: true,
          payment_method: true,
          order_date: true,
        },
      }),
    ]);

    return {
      activeOutlets,
      activeTerminals,
      openShifts,
      todaySalesCount: todaySalesAgg._count.id,
      todaySalesTotal: todaySalesAgg._sum.total_amount ?? 0,
      recentTransactions,
    };
  }

  // ==================== PHASE 7: PROMOTIONS & LOYALTY ====================
  async listPromotions(companyId: string) {
    return this.prisma.posPromotion.findMany({
      where: { company_id: companyId, is_active: true },
      orderBy: { created_at: 'desc' },
    });
  }

  async createPromotion(
    companyId: string,
    dto: {
      outlet_id?: string;
      code: string;
      name: string;
      discount_type: 'PERCENT' | 'FIXED';
      discount_value: number;
      min_purchase?: number;
    },
  ) {
    return this.prisma.posPromotion.create({
      data: {
        company_id: companyId,
        outlet_id: dto.outlet_id,
        code: dto.code,
        name: dto.name,
        discount_type: dto.discount_type,
        discount_value: dto.discount_value,
        min_purchase: dto.min_purchase ?? 0,
      },
    });
  }

  async getCustomerLoyalty(companyId: string, customerId: string) {
    const txs = await this.prisma.posLoyaltyTransaction.findMany({
      where: { company_id: companyId, customer_id: customerId },
      orderBy: { created_at: 'desc' },
    });
    const balance = txs.reduce((sum, t) => sum + t.points_delta, 0);
    return { customerId, balance, transactions: txs };
  }

  async recordLoyaltyPoints(
    companyId: string,
    dto: { customer_id: string; sales_order_id?: string; points_delta: number; reason: string },
  ) {
    return this.prisma.posLoyaltyTransaction.create({
      data: {
        company_id: companyId,
        customer_id: dto.customer_id,
        sales_order_id: dto.sales_order_id,
        points_delta: dto.points_delta,
        reason: dto.reason,
      },
    });
  }
}
