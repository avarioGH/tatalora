import {
  Injectable,
  Optional,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { InventoryService } from '../inventory/inventory.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SalesCompletedEvent } from '../events/sales-completed.event';
import { InventoryValuationEvent } from '../events/accounting.events';
import { SequenceService } from '../reports/sequence.service';
import { PosContextResolver } from './pos-context.resolver';
import { PosFoundationService } from './pos-foundation.service';
import { GlService } from '../gl/gl.service';
import {
  CloseShiftDto,
  OpenShiftDto,
  PosCheckoutDto,
  PosPaymentMethod,
} from './dto/pos.dto';

const PAYMENT_METHOD_ACCOUNT_TYPES: Record<PosPaymentMethod, string[]> = {
  CASH: ['Cash', 'Petty Cash'],
  QRIS: ['Digital Wallet', 'Bank'],
  EWALLET: ['Digital Wallet', 'Bank'],
  DEBIT: ['Bank'],
  CREDIT: ['Bank'],
  BANK_TRANSFER: ['Bank'],
};

@Injectable()
export class PosService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
    private inventoryService: InventoryService,
    private notificationService: NotificationService,
    private sequenceService: SequenceService,
    private contextResolver: PosContextResolver,
    @Optional() private foundationService?: PosFoundationService,
    @Optional() private glService?: GlService,
  ) {}

  private roundMoney(val: number): number {
    return Math.round(Number(val || 0) * 100) / 100;
  }

  private async resolveCheckoutSettings(
    tx: any,
    companyId: string,
    outletId?: string | null,
    terminalId?: string | null,
  ) {
    if (this.foundationService) {
      const s = await this.foundationService.getEffectiveSettings(
        companyId,
        outletId ?? undefined,
        terminalId ?? undefined,
      );
      const profile = s.business_profile?.value === 'FNB' ? 'FNB' : 'RETAIL';
      return {
        businessProfile: profile,
        taxEnabled: s.tax_enabled?.value === true,
        taxRatePercent: Number(
          s.tax_rate_percent?.value ?? (profile === 'FNB' ? 10 : 11),
        ),
        serviceFeeEnabled: s.service_fee_enabled?.value === true,
        serviceFeePercent: Number(s.service_fee_percent?.value ?? 0),
        allowNegativeStock: s.allow_negative_stock?.value === true,
      };
    }

    const rows: any[] =
      (await tx.posSetting?.findMany?.({
        where: { company_id: companyId },
      })) || [];
    const byKey = new Map<string, any>();
    for (const r of rows) {
      if (!r.outlet_id && !r.terminal_id) byKey.set(r.key, r.value);
    }
    if (outletId) {
      for (const r of rows) {
        if (r.outlet_id === outletId && !r.terminal_id) byKey.set(r.key, r.value);
      }
    }
    if (terminalId) {
      for (const r of rows) {
        if (r.terminal_id === terminalId) byKey.set(r.key, r.value);
      }
    }
    const profile = byKey.get('business_profile') === 'FNB' ? 'FNB' : 'RETAIL';
    return {
      businessProfile: profile,
      taxEnabled: byKey.get('tax_enabled') === true,
      taxRatePercent: Number(
        byKey.get('tax_rate_percent') ?? (profile === 'FNB' ? 10 : 11),
      ),
      serviceFeeEnabled: byKey.get('service_fee_enabled') === true,
      serviceFeePercent: Number(byKey.get('service_fee_percent') ?? 0),
      allowNegativeStock: byKey.get('allow_negative_stock') === true,
    };
  }

  async processCheckout(
    companyId: string,
    userId: string,
    dto: PosCheckoutDto,
  ) {
    const {
      warehouseId,
      paymentMethod,
      items,
      idempotency_key,
      newCustomerName,
      newCustomerPhone,
      newCustomerAddress,
    } = dto;
    let customerId = dto.customerId;
    let totalPosCogs = 0;

    const _posResult = await this.prisma.$transaction(
      async (tx) => {
        // 0. Idempotency Check
        const existingOrder = await tx.salesOrder.findFirst({
          where: {
            company_id: companyId,
            ecommerce_session_id: idempotency_key,
          },
        });
        if (existingOrder) {
          throw new ConflictException(
            'Transaction with this idempotency key already exists.',
          );
        }

        // 1. Validate Warehouse (tenant-scoped)
        let resolvedWarehouseId = warehouseId;
        if (resolvedWarehouseId) {
          const wh = await tx.warehouse.findFirst({
            where: { id: resolvedWarehouseId, company_id: companyId },
          });
          if (!wh) {
            throw new NotFoundException(
              'Warehouse not found or unauthorized for this company.',
            );
          }
        } else {
          const defaultWh = await tx.warehouse.findFirst({
            where: { company_id: companyId },
          });
          if (!defaultWh) {
            throw new BadRequestException(
              'No warehouse configured for this company.',
            );
          }
          resolvedWarehouseId = defaultWh.id;
        }

        // 2. Validate Customer (tenant-scoped) or create Walk-in/New Customer
        if (customerId) {
          const cust = await tx.customer.findFirst({
            where: { id: customerId, company_id: companyId },
          });
          if (!cust) {
            throw new NotFoundException(
              'Customer not found or unauthorized for this company.',
            );
          }
        } else if (newCustomerName) {
          const custCode = await this.sequenceService.generateNumber(
            tx,
            companyId,
            'CUST',
            'CUST',
          );
          const newCust = await tx.customer.create({
            data: {
              company_id: companyId,
              name: newCustomerName,
              phone: newCustomerPhone || undefined,
              address: newCustomerAddress || undefined,
              status: true,
              code: custCode,
            },
          });
          customerId = newCust.id;
        }

        // 3. Resolve Active Shift & POS Policies (Tax, Service Fee, Negative Stock)
        const activeShift = await tx.posShift.findFirst({
          where: { company_id: companyId, user_id: userId, status: 'OPEN' },
        });
        const posSettings = await this.resolveCheckoutSettings(
          tx,
          companyId,
          activeShift?.outlet_id,
          activeShift?.terminal_id,
        );

        // 4. Server-Authoritative Product & Pricing Lookup
        const productIds = [...new Set(items.map((i) => i.productId))];
        const products = await tx.product.findMany({
          where: {
            id: { in: productIds },
            company_id: companyId,
            deleted_at: null,
          },
        });
        const productMap = new Map(products.map((p) => [p.id, p]));

        let subtotalDec = new Prisma.Decimal(0);
        const resolvedItems: Array<{
          productId: string;
          qty: number;
          unitPrice: Prisma.Decimal;
          lineSubtotal: Prisma.Decimal;
        }> = [];

        for (const item of items) {
          const product = productMap.get(item.productId);
          if (!product) {
            throw new NotFoundException(
              `Product ${item.productId} not found or unauthorized for this company.`,
            );
          }
          if (!product.status) {
            throw new BadRequestException(
              `Product "${product.name}" is inactive and cannot be sold.`,
            );
          }

          const unitPrice = new Prisma.Decimal(product.selling_price ?? 0);
          const qtyDec = new Prisma.Decimal(item.qty);
          const lineSubtotal = unitPrice.mul(qtyDec);

          subtotalDec = subtotalDec.add(lineSubtotal);
          resolvedItems.push({
            productId: product.id,
            qty: item.qty,
            unitPrice,
            lineSubtotal,
          });
        }

        const taxDec = posSettings.taxEnabled
          ? subtotalDec.mul(posSettings.taxRatePercent).div(100)
          : new Prisma.Decimal(0);
        const serviceFeeDec =
          posSettings.serviceFeeEnabled && posSettings.serviceFeePercent > 0
            ? subtotalDec.mul(posSettings.serviceFeePercent).div(100)
            : new Prisma.Decimal(0);
        const totalDec = subtotalDec.add(taxDec).add(serviceFeeDec);

        const serverSubtotalNum = this.roundMoney(subtotalDec.toNumber());
        const serverTaxNum = this.roundMoney(taxDec.toNumber());
        const serverServiceFeeNum = this.roundMoney(serviceFeeDec.toNumber());
        const serverTotalNum = this.roundMoney(totalDec.toNumber());

        // Detect stale cart / client price manipulation
        if (
          dto.total !== undefined &&
          Math.abs(dto.total - serverTotalNum) > 0.01
        ) {
          throw new BadRequestException({
            code: 'PRICE_MISMATCH',
            message:
              'Cart prices or tax settings have changed. Please refresh your cart and confirm the updated total.',
            serverTotal: serverTotalNum,
            clientTotal: dto.total,
          });
        }

        const tenderedAmount =
          dto.paidAmount !== undefined ? dto.paidAmount : serverTotalNum;
        if (tenderedAmount < serverTotalNum - 0.01) {
          throw new BadRequestException(
            `Insufficient payment: tendered ${tenderedAmount} is less than total ${serverTotalNum}.`,
          );
        }

        const appliedPaidAmount = serverTotalNum;
        const changeDue =
          paymentMethod === 'CASH'
            ? Math.max(0, this.roundMoney(tenderedAmount - appliedPaidAmount))
            : 0;

        // 5. Explicit PosPaymentMapping -> CashAccount Lookup (never arbitrary findFirst)
        let cashAccount: any = null;
        if (typeof (tx as any).posPaymentMapping?.findFirst === 'function') {
          const explicitMapping = await (tx as any).posPaymentMapping.findFirst({
            where: {
              company_id: companyId,
              payment_method: paymentMethod,
              is_enabled: true,
              OR: [
                ...(activeShift?.outlet_id ? [{ outlet_id: activeShift.outlet_id }] : []),
                { outlet_id: null },
              ],
            },
            orderBy: { outlet_id: 'desc' },
          });
          if (explicitMapping?.cash_account_id) {
            cashAccount = await tx.cashAccount.findFirst({
              where: {
                id: explicitMapping.cash_account_id,
                company_id: companyId,
                status: true,
                deleted_at: null,
              },
            });
          }
        }

        const allowedAccountTypes =
          PAYMENT_METHOD_ACCOUNT_TYPES[paymentMethod] || ['Cash'];
        if (!cashAccount) {
          cashAccount = await tx.cashAccount.findFirst({
            where: {
              company_id: companyId,
              status: true,
              deleted_at: null,
              account_type: { in: allowedAccountTypes },
            },
            orderBy: { created_at: 'asc' },
          });
        }
        if (!cashAccount) {
          throw new BadRequestException({
            code: 'PAYMENT_ACCOUNT_NOT_CONFIGURED',
            message: `No active CashAccount configured for payment method ${paymentMethod} (expected types: ${allowedAccountTypes.join(', ')}).`,
          });
        }

        const soNo = await this.sequenceService.generateNumber(
          tx,
          companyId,
          'POS',
          'POS',
        );

        const salesOrder = await tx.salesOrder.create({
          data: {
            company_id: companyId,
            warehouse_id: resolvedWarehouseId,
            pos_shift_id: activeShift?.id ?? null,
            channel: 'POS',
            order_number: soNo,
            ecommerce_session_id: idempotency_key,
            customer_id: customerId,
            order_date: new Date(),
            status: 'COMPLETED',
            subtotal: serverSubtotalNum,
            tax: serverTaxNum,
            total_amount: serverTotalNum,
            payment_status: 'PAID',
            payment_method: paymentMethod,
          },
        });

        // 6. Create Items & Deduct Inventory (respecting negative stock policy)
        for (const item of resolvedItems) {
          await tx.salesOrderItem.create({
            data: {
              sales_order_id: salesOrder.id,
              product_id: item.productId,
              qty: item.qty,
              unit_price: item.unitPrice.toNumber(),
              subtotal: item.lineSubtotal.toNumber(),
            },
          });

          const issueRes = await this.inventoryService.issueStock(tx as any, {
            companyId,
            warehouseId: resolvedWarehouseId,
            productId: item.productId,
            quantity: item.qty,
            referenceType: 'POS_SALE',
            referenceId: salesOrder.id,
            allowNegative: posSettings.allowNegativeStock,
            description: `POS Sale ${soNo}`,
            userId,
          });
          totalPosCogs += issueRes.consumedCost;
        }

        // 7. Create Payment & FinanceTransaction with collision-safe SequenceService
        const paymentNo = await this.sequenceService.generateNumber(
          tx,
          companyId,
          'PAY',
          'PAY',
        );
        const payment = await tx.payment.create({
          data: {
            company_id: companyId,
            customer_id: customerId || undefined,
            payment_number: paymentNo,
            payment_date: new Date(),
            amount: appliedPaidAmount,
            payment_method: paymentMethod,
            reference: `POS Sale ${soNo}`,
            created_by: userId,
          },
        });

        await tx.paymentAllocation.create({
          data: {
            payment_id: payment.id,
            sales_order_id: salesOrder.id,
            amount: appliedPaidAmount,
          },
        });

        const trxNo = await this.sequenceService.generateNumber(
          tx,
          companyId,
          'TRX',
          'TRX',
        );
        await tx.financeTransaction.create({
          data: {
            company_id: companyId,
            cash_account_id: cashAccount.id,
            transaction_no: trxNo,
            transaction_type: 'Income',
            transaction_date: new Date(),
            total_amount: appliedPaidAmount,
            reference_type: 'POS',
            reference_id: salesOrder.id,
            description: `Pembayaran POS #${soNo}`,
            status: 'COMPLETED',
            created_by: userId,
          },
        });

        // 8. Audit Log
        await tx.auditLog.create({
          data: {
            company_id: companyId,
            user_id: userId,
            action: 'CREATE',
            entity: 'POS_Transaction',
            entity_id: salesOrder.id,
            after_data: {
              order_number: soNo,
              total_amount: serverTotalNum,
              tendered_amount: tenderedAmount,
              change_due: changeDue,
              payment_method: paymentMethod,
              cash_account_id: cashAccount.id,
            },
          },
        });

        // 9. Emit Domain Events for Accounting Integration
        await this.eventEmitter.emitAsync(
          'sales.completed',
          new SalesCompletedEvent({
            companyId,
            sourceEntityId: salesOrder.id,
            payload: {
              totalAmount: salesOrder.total_amount,
              subtotalAmount: serverSubtotalNum,
              taxAmount: serverTaxNum,
              serviceFeeAmount: serverServiceFeeNum,
              paidAmount: appliedPaidAmount,
              paymentMethod,
              cashAccountId: cashAccount.id,
              userId,
            },
            tx: tx as any,
          }),
        );

        if (totalPosCogs > 0) {
          await this.eventEmitter.emitAsync(
            'inventory.valuation',
            new InventoryValuationEvent(
              companyId,
              salesOrder.id,
              `VAL-POS-${salesOrder.id}`,
              new Date(),
              {
                type: 'COGS',
                totalValue: totalPosCogs,
                description: 'COGS for POS ' + salesOrder.order_number,
              },
              tx,
            ),
          );
        }

        return {
          ...salesOrder,
          tendered_amount: tenderedAmount,
          change_due: changeDue,
        };
      },
      {
        timeout: 30000,
        maxWait: 10000,
      },
    );

    // Notify owners (non-blocking)
    try {
      await this.notificationService.sendToOwners(companyId, {
        type: 'POS_SALE',
        title: '🛒 Penjualan POS Baru',
        message: `Transaksi POS senilai Rp ${Math.round(_posResult.total_amount).toLocaleString('id-ID')} berhasil dicatat.`,
        severity: 'SUCCESS',
        entityType: 'SALES_ORDER',
        actionUrl: '/pos/reports',
        idempotencyKey: `pos-sale-notif-${idempotency_key}`,
      });
    } catch (_ne) {
      /* silent */
    }

    return _posResult;
  }

  async getHistory(companyId: string, warehouseId?: string) {
    return this.prisma.salesOrder.findMany({
      where: {
        company_id: companyId,
        ...(warehouseId ? { warehouse_id: warehouseId } : {}),
        status: 'COMPLETED',
        order_number: { startsWith: 'POS' },
      },
      include: {
        customer: true,
        allocations: true,
        items: {
          include: { product: true },
        },
      },
      orderBy: { order_date: 'desc' },
    });
  }

  async getCurrentShift(companyId: string, userId: string) {
    const shift = await this.prisma.posShift.findFirst({
      where: {
        company_id: companyId,
        user_id: userId,
        status: 'OPEN',
      },
      include: {
        outlet: { select: { id: true, code: true, name: true, status: true } },
        terminal: { select: { id: true, code: true, name: true, status: true } },
      },
    });

    if (!shift) {
      return { recoveryStatus: 'NO_ACTIVE_SESSION', shift: null };
    }

    if (shift.outlet && !shift.outlet.status) {
      return { recoveryStatus: 'OUTLET_INACTIVE', shift };
    }
    if (shift.terminal && !shift.terminal.status) {
      return { recoveryStatus: 'TERMINAL_INACTIVE', shift };
    }
    if (shift.outlet_id) {
      const emp = await this.prisma.posOutletEmployee.findFirst({
        where: {
          company_id: companyId,
          outlet_id: shift.outlet_id,
          user_id: userId,
          status: true,
        },
      });
      if (!emp) {
        return { recoveryStatus: 'ACCESS_REVOKED', shift };
      }
    }

    return { recoveryStatus: 'ACTIVE_AND_AUTHORIZED', shift };
  }

  async listSessions(
    companyId: string,
    query: {
      status?: string;
      outletId?: string;
      terminalId?: string;
      userId?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit || 20)));
    const where = {
      company_id: companyId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.outletId ? { outlet_id: query.outletId } : {}),
      ...(query.terminalId ? { terminal_id: query.terminalId } : {}),
      ...(query.userId ? { user_id: query.userId } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.posShift.findMany({
        where,
        include: {
          outlet: { select: { id: true, code: true, name: true } },
          terminal: { select: { id: true, code: true, name: true } },
        },
        orderBy: { start_time: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.posShift.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
    };
  }

  // ==================== PHASE 3: HOLD & RESUME ORDERS ====================
  async holdOrder(
    companyId: string,
    userId: string,
    dto: { warehouseId?: string; customerId?: string; items: Array<{ productId: string; qty: number }> },
  ) {
    let resolvedWarehouseId = dto.warehouseId;
    if (!resolvedWarehouseId) {
      const wh = await this.prisma.warehouse.findFirst({ where: { company_id: companyId } });
      resolvedWarehouseId = wh?.id;
    }

    return this.prisma.$transaction(async (tx) => {
      const soNo = await this.sequenceService.generateNumber(tx, companyId, 'HOLD', 'HOLD');
      const order = await tx.salesOrder.create({
        data: {
          company_id: companyId,
          warehouse_id: resolvedWarehouseId,
          customer_id: dto.customerId,
          order_number: soNo,
          order_date: new Date(),
          status: 'HELD',
          total_amount: 0,
          payment_status: 'UNPAID',
          payment_method: 'CASH',
        },
      });
      for (const item of dto.items) {
        await tx.salesOrderItem.create({
          data: {
            sales_order_id: order.id,
            product_id: item.productId,
            qty: item.qty,
            unit_price: 0,
            subtotal: 0,
          },
        });
      }
      return order;
    });
  }

  async listHeldOrders(companyId: string) {
    return this.prisma.salesOrder.findMany({
      where: { company_id: companyId, status: 'HELD' },
      include: { items: { include: { product: true } }, customer: true },
      orderBy: { order_date: 'desc' },
    });
  }

  async cancelHeldOrder(companyId: string, id: string) {
    const existing = await this.prisma.salesOrder.findFirst({
      where: { id, company_id: companyId, status: 'HELD' },
    });
    if (!existing) throw new NotFoundException('Held order not found.');
    return this.prisma.salesOrder.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }

  // ==================== PHASE 6: CASH DRAWER & REFUNDS ====================
  async listCashMovements(companyId: string, shiftId?: string) {
    return this.prisma.posCashMovement.findMany({
      where: { company_id: companyId, ...(shiftId ? { shift_id: shiftId } : {}) },
      orderBy: { created_at: 'desc' },
      take: 50,
    });
  }

  async recordCashMovement(
    companyId: string,
    userId: string,
    dto: { movement_type: 'CASH_IN' | 'CASH_OUT' | 'SAFE_DROP'; amount: number; reason: string },
  ) {
    if (dto.amount <= 0) {
      throw new BadRequestException('Amount must be greater than zero.');
    }
    return this.prisma.$transaction(async (tx) => {
      const shift = await tx.posShift.findFirst({
        where: { company_id: companyId, user_id: userId, status: 'OPEN' },
      });
      if (!shift) {
        throw new BadRequestException('An OPEN shift is required to record cash movements.');
      }
      const movement = await tx.posCashMovement.create({
        data: {
          company_id: companyId,
          shift_id: shift.id,
          outlet_id: shift.outlet_id,
          user_id: userId,
          movement_type: dto.movement_type,
          amount: new Prisma.Decimal(dto.amount),
          reason: dto.reason,
        },
      });
      await tx.auditLog.create({
        data: {
          company_id: companyId,
          user_id: userId,
          action: dto.movement_type,
          entity: 'PosCashMovement',
          entity_id: movement.id,
          after_data: { amount: dto.amount, reason: dto.reason },
        },
      });
      return movement;
    });
  }

  async processRefund(
    companyId: string,
    userId: string,
    dto: {
      salesOrderId: string;
      refundAmount: number;
      reason: string;
      disposition: 'RESTOCK' | 'DAMAGED';
      items?: Array<{ productId: string; qty: number }>;
    },
  ) {
    if (dto.refundAmount <= 0) {
      throw new BadRequestException('Refund amount must be positive.');
    }
    const refundAmount = this.roundMoney(dto.refundAmount);

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.salesOrder.findFirst({
        where: {
          id: dto.salesOrderId,
          company_id: companyId,
          status: { in: ['COMPLETED', 'PARTIALLY_RETURNED'] },
        },
        include: { items: true },
      });
      if (!order) {
        throw new NotFoundException('Completed sales order not found.');
      }

      const priorRefundLogs =
        (await tx.auditLog?.findMany?.({
          where: {
            company_id: companyId,
            entity: 'SalesOrder',
            entity_id: order.id,
            action: 'POS_REFUND',
          },
        })) || [];
      const previouslyRefundedAmount = priorRefundLogs.reduce(
        (s: number, l: any) => s + Number((l.after_data as any)?.refundAmount || 0),
        0,
      );
      const remainingRefundableAmount = this.roundMoney(
        Number(order.total_amount) - previouslyRefundedAmount,
      );

      if (refundAmount > remainingRefundableAmount + 0.01) {
        throw new BadRequestException(
          `Refund amount (${refundAmount}) exceeds remaining refundable total (${remainingRefundableAmount}).`,
        );
      }

      // Resolve returned quantities safely
      const returnedSoFarByProduct = new Map<string, number>();
      for (const l of priorRefundLogs) {
        for (const ret of (l.after_data as any)?.items || []) {
          returnedSoFarByProduct.set(
            ret.productId,
            (returnedSoFarByProduct.get(ret.productId) || 0) + Number(ret.qty || 0),
          );
        }
      }

      let returnItems: Array<{ productId: string; qty: number }> = [];
      if (Array.isArray(dto.items) && dto.items.length > 0) {
        for (const reqItem of dto.items) {
          const oi = (order.items || []).find(
            (i: any) => i.product_id === reqItem.productId,
          );
          if (!oi) {
            throw new BadRequestException(
              `Product ${reqItem.productId} does not belong to POS order ${order.order_number}.`,
            );
          }
          const alreadyRet = returnedSoFarByProduct.get(reqItem.productId) || 0;
          const remainingQty = oi.qty - alreadyRet;
          if (reqItem.qty <= 0 || reqItem.qty > remainingQty + 0.0001) {
            throw new BadRequestException(
              `Invalid return quantity (${reqItem.qty}) for product ${reqItem.productId}. Remaining returnable: ${Math.max(0, remainingQty)}.`,
            );
          }
          returnItems.push({ productId: reqItem.productId, qty: reqItem.qty });
        }
      } else if (Math.abs(refundAmount - remainingRefundableAmount) <= 0.01) {
        for (const oi of order.items || []) {
          const alreadyRet = returnedSoFarByProduct.get(oi.product_id) || 0;
          const rem = oi.qty - alreadyRet;
          if (rem > 0) returnItems.push({ productId: oi.product_id, qty: rem });
        }
      } else if ((order.items || []).length === 1) {
        const oi = order.items[0];
        const taxRatio =
          Number(order.total_amount) > 0 && Number(order.tax || 0) > 0
            ? 1 - Number(order.tax) / Number(order.total_amount)
            : 1;
        const unitGrossWithTax = Number(oi.unit_price || 0) / (taxRatio || 1);
        const inferredQty =
          unitGrossWithTax > 0 ? refundAmount / unitGrossWithTax : 0;
        const roundedQty = Math.round(inferredQty * 10000) / 10000;
        const alreadyRet = returnedSoFarByProduct.get(oi.product_id) || 0;
        if (roundedQty > 0 && roundedQty <= oi.qty - alreadyRet + 0.0001) {
          returnItems.push({ productId: oi.product_id, qty: roundedQty });
        }
      }

      const refundRefId = `${order.id}-RET-${priorRefundLogs.length + 1}`;
      let restoredCogs = 0;

      if (dto.disposition === 'RESTOCK' && returnItems.length > 0) {
        let targetWhId = order.warehouse_id;
        if (!targetWhId) {
          const wh = await tx.warehouse.findFirst({
            where: { company_id: companyId },
          });
          targetWhId = wh?.id ?? null;
        }
        if (targetWhId) {
          for (const ret of returnItems) {
            let unitCost = 0;
            const origMov = await (tx as any).stockMovement?.findFirst?.({
              where: {
                company_id: companyId,
                transaction_id: order.id,
                transaction_type: 'POS_SALE',
                product_id: ret.productId,
              },
            });
            if (origMov && typeof (tx as any).costLayerConsumption?.findMany === 'function') {
              const consumptions = await (tx as any).costLayerConsumption.findMany({
                where: { stock_movement_id: origMov.id, company_id: companyId },
              });
              const totQ = consumptions.reduce((s: number, c: any) => s + Number(c.quantity || 0), 0);
              const totC = consumptions.reduce((s: number, c: any) => s + Number(c.total_cost || 0), 0);
              if (totQ > 0) unitCost = totC / totQ;
            }
            if (!unitCost) {
              const prod = await tx.product.findUnique({
                where: { id: ret.productId },
                select: { purchase_price: true },
              });
              unitCost = Number(prod?.purchase_price || 0);
            }

            await this.inventoryService.receiveStock(tx as any, {
              companyId,
              warehouseId: targetWhId,
              productId: ret.productId,
              quantity: ret.qty,
              unitCost,
              referenceType: 'POS_RETURN',
              referenceId: refundRefId,
              description: `POS Return ${order.order_number}: ${dto.reason}`,
              userId,
            });
            restoredCogs += unitCost * ret.qty;
          }
        }
      }

      restoredCogs = this.roundMoney(restoredCogs);
      if (restoredCogs > 0) {
        await this.eventEmitter.emitAsync(
          'inventory.valuation',
          new InventoryValuationEvent(
            companyId,
            refundRefId,
            `VAL-POS-RET-${refundRefId}`,
            new Date(),
            {
              type: 'SALES_RETURN_COGS',
              totalValue: restoredCogs,
              description: `COGS Reversal for POS Return ${order.order_number}`,
              userId,
            },
            tx as any,
          ),
        );
      }

      // Cash Out + GL Revenue Return & Cash Reversal
      const origFinTx = await (tx as any).financeTransaction?.findFirst?.({
        where: { company_id: companyId, reference_type: 'POS', reference_id: order.id },
      });
      const cashAccount = origFinTx?.cash_account_id
        ? await tx.cashAccount.findFirst({
            where: { id: origFinTx.cash_account_id, company_id: companyId },
          })
        : await tx.cashAccount.findFirst({
            where: { company_id: companyId, status: true, deleted_at: null },
            orderBy: { created_at: 'asc' },
          });

      if (cashAccount) {
        const trxNo = await this.sequenceService.generateNumber(
          tx,
          companyId,
          'TRX',
          'TRX',
        );
        await tx.financeTransaction.create({
          data: {
            company_id: companyId,
            cash_account_id: cashAccount.id,
            transaction_no: trxNo,
            transaction_type: 'Cash Out',
            transaction_date: new Date(),
            total_amount: refundAmount,
            reference_type: 'POS_RETURN',
            reference_id: refundRefId,
            description: `Refund POS #${order.order_number}: ${dto.reason}`,
            status: 'COMPLETED',
            created_by: userId,
          },
        });

        let cashCoaId = cashAccount.chart_of_account_id;
        if (!cashCoaId && typeof (tx as any).chartOfAccount?.findFirst === 'function') {
          const coa = await tx.chartOfAccount.findFirst({
            where: {
              company_id: companyId,
              account_code: { in: ['1-10001', '1-10002', '1-1001', '1000'] },
            },
          });
          if (coa) {
            cashCoaId = coa.id;
            await tx.cashAccount.update({
              where: { id: cashAccount.id },
              data: { chart_of_account_id: coa.id },
            });
          }
        }

        if (this.glService && cashCoaId && typeof (tx as any).chartOfAccount?.findFirst === 'function') {
          let returnCoa: any = null;
          for (const code of ['4-40200', '4-1100', '4100', '4-40001']) {
            returnCoa = await tx.chartOfAccount.findFirst({
              where: { company_id: companyId, account_code: code },
            });
            if (returnCoa) break;
          }
          if (!returnCoa) {
            returnCoa = await tx.chartOfAccount.findFirst({
              where: {
                company_id: companyId,
                account_name: { contains: 'Retur', mode: 'insensitive' },
              },
            });
          }

          if (returnCoa) {
            const refundTax =
              Number(order.total_amount) > 0 && Number(order.tax || 0) > 0
                ? this.roundMoney(refundAmount * (Number(order.tax) / Number(order.total_amount)))
                : 0;
            const refundNetRev = this.roundMoney(refundAmount - refundTax);

            const jItems: Array<{ accountId: string; debit: number; credit: number }> = [
              { accountId: returnCoa.id, debit: refundNetRev, credit: 0 },
              { accountId: cashCoaId, debit: 0, credit: refundAmount },
            ];
            if (refundTax > 0.005) {
              const outTaxCoa = await tx.chartOfAccount.findFirst({
                where: {
                  company_id: companyId,
                  account_code: { in: ['2-20500', '2-20200'] },
                },
              });
              if (outTaxCoa) {
                jItems.push({ accountId: outTaxCoa.id, debit: refundTax, credit: 0 });
              } else {
                jItems[0].debit = refundAmount;
              }
            }

            await this.glService.createJournalEntryWithinTx(tx as any, {
              companyId,
              userId,
              entryDate: new Date(),
              referenceType: 'POS_RETURN',
              referenceId: refundRefId,
              description: `Retur Penjualan POS ${order.order_number}: ${dto.reason}`,
              items: jItems,
            });
          }
        }
      }

      const newCumulativeRefund = this.roundMoney(
        previouslyRefundedAmount + refundAmount,
      );
      const isFullRefund =
        newCumulativeRefund >= Number(order.total_amount) - 0.01;

      const updated = await tx.salesOrder.update({
        where: { id: order.id },
        data: {
          status: isFullRefund ? 'RETURNED' : 'PARTIALLY_RETURNED',
          payment_status: isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
        },
      });

      await tx.auditLog.create({
        data: {
          company_id: companyId,
          user_id: userId,
          action: 'POS_REFUND',
          entity: 'SalesOrder',
          entity_id: order.id,
          after_data: {
            refundRefId,
            refundAmount,
            restoredCogs,
            items: returnItems,
            reason: dto.reason,
            disposition: dto.disposition,
          },
        },
      });

      return updated;
    });
  }

  async getSessionDetails(companyId: string, sessionId: string) {
    const session = await this.prisma.posShift.findFirst({
      where: { id: sessionId, company_id: companyId },
      include: {
        outlet: { select: { id: true, code: true, name: true } },
        terminal: { select: { id: true, code: true, name: true } },
      },
    });
    if (!session) {
      throw new NotFoundException('POS session not found.');
    }
    return session;
  }

  async checkSessionReadiness(
    companyId: string,
    userId: string,
    outletId: string,
    terminalId: string,
  ) {
    const ctx = await this.contextResolver.resolveContext(
      companyId,
      userId,
      outletId,
      terminalId,
    );

    const checks: Array<{
      code: string;
      severity: 'READY' | 'WARNING' | 'BLOCKED';
      message: string;
    }> = [];

    if (ctx.activeShiftId) {
      checks.push({
        code: 'EXISTING_ACTIVE_SHIFT',
        severity: 'BLOCKED',
        message: 'Cashier already has an open shift.',
      });
    }

    if (ctx.terminal.sessionPolicy === 'SINGLE_ACTIVE') {
      const terminalShift = await this.prisma.posShift.findFirst({
        where: { company_id: companyId, terminal_id: terminalId, status: 'OPEN' },
      });
      if (terminalShift) {
        checks.push({
          code: 'TERMINAL_OCCUPIED',
          severity: 'BLOCKED',
          message: 'Another active session is already open on this terminal.',
        });
      }
    }

    if (ctx.paymentMappings.length === 0) {
      checks.push({
        code: 'NO_PAYMENT_MAPPING',
        severity: 'WARNING',
        message: 'No explicit payment mappings configured for this outlet.',
      });
    }

    const requireAttendance =
      ctx.effectiveSettings['require_active_attendance']?.value === true;
    if (requireAttendance && !ctx.activeAttendanceId) {
      checks.push({
        code: 'ATTENDANCE_REQUIRED',
        severity: 'BLOCKED',
        message: 'Active attendance clock-in is required before opening a session.',
      });
    }

    const requirePic = ctx.effectiveSettings['require_active_pic']?.value === true;
    if (requirePic && !ctx.activePicId) {
      checks.push({
        code: 'PIC_REQUIRED',
        severity: 'BLOCKED',
        message: 'An active PIC assignment is required for this outlet.',
      });
    }

    const hasBlocked = checks.some((c) => c.severity === 'BLOCKED');
    const hasWarning = checks.some((c) => c.severity === 'WARNING');

    return {
      status: hasBlocked ? 'BLOCKED' : hasWarning ? 'WARNING' : 'READY',
      checks,
      context: ctx,
    };
  }

  async openShift(companyId: string, userId: string, dto: OpenShiftDto) {
    const readiness = await this.checkSessionReadiness(
      companyId,
      userId,
      dto.outletId,
      dto.terminalId,
    );

    const matchedExceptionIds: string[] = [];
    if (readiness.status === 'BLOCKED') {
      const blockedChecks = readiness.checks.filter((c) => c.severity === 'BLOCKED');
      const nonOverridable = blockedChecks.filter(
        (c) => !['ATTENDANCE_REQUIRED', 'PIC_REQUIRED'].includes(c.code),
      );
      if (nonOverridable.length > 0) {
        throw new BadRequestException({
          code: 'SESSION_NOT_READY',
          message: 'Session readiness check failed.',
          checks: readiness.checks,
        });
      }

      const approvedExceptions = await this.prisma.posApprovalRequest.findMany({
        where: {
          company_id: companyId,
          outlet_id: readiness.context.outlet.id,
          requester_id: userId,
          target_id: readiness.context.terminal.id,
          request_type: 'SESSION_EXCEPTION',
          status: 'APPROVED',
        },
      });

      const nowMs = Date.now();
      for (const blocker of blockedChecks) {
        const match = approvedExceptions.find((ex) => {
          const p = (ex.payload || {}) as { blocker_code?: string; expires_at?: string };
          const notExpired = !p.expires_at || new Date(p.expires_at).getTime() > nowMs;
          return p.blocker_code === blocker.code && notExpired;
        });
        if (!match) {
          throw new BadRequestException({
            code: 'SESSION_NOT_READY',
            message: `Missing valid approved SESSION_EXCEPTION for ${blocker.code}.`,
            checks: readiness.checks,
          });
        }
        matchedExceptionIds.push(match.id);
      }
    }

    const ctx = readiness.context;
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const reservedForOther = await tx.posHandover.findFirst({
        where: {
          company_id: companyId,
          outlet_id: ctx.outlet.id,
          handover_type: 'CASHIER',
          status: 'AWAITING_INCOMING_OPENING',
          to_user_id: { not: userId },
          AND: [
            { OR: [{ terminal_id: ctx.terminal.id }, { terminal_id: null }] },
            { OR: [{ expires_at: null }, { expires_at: { gt: now } }] },
          ],
        },
      });
      if (reservedForOther) {
        throw new ConflictException(
          'TERMINAL_RESERVED: Terminal is reserved for an approved cashier handover.',
        );
      }

      const awaitingHandover = await tx.posHandover.findFirst({
        where: {
          company_id: companyId,
          outlet_id: ctx.outlet.id,
          to_user_id: userId,
          handover_type: 'CASHIER',
          status: 'AWAITING_INCOMING_OPENING',
          OR: [{ expires_at: null }, { expires_at: { gt: now } }],
        },
      });

      const shift = await tx.posShift.create({
        data: {
          company_id: companyId,
          outlet_id: ctx.outlet.id,
          terminal_id: ctx.terminal.id,
          warehouse_id: ctx.terminal.warehouseId,
          user_id: userId,
          attendance_id: ctx.activeAttendanceId,
          pic_assignment_id: ctx.activePicId,
          handover_id: awaitingHandover?.id ?? null,
          starting_cash: new Prisma.Decimal(dto.startingCash),
          status: 'OPEN',
        },
      });

      if (matchedExceptionIds.length > 0) {
        const consumed = await tx.posApprovalRequest.updateMany({
          where: {
            id: { in: matchedExceptionIds },
            company_id: companyId,
            status: 'APPROVED',
          },
          data: { status: 'CONSUMED' },
        });
        if (consumed.count !== matchedExceptionIds.length) {
          throw new ConflictException('SESSION_EXCEPTION was already consumed.');
        }
      }

      if (awaitingHandover) {
        await tx.posHandover.update({
          where: { id: awaitingHandover.id },
          data: {
            status: 'COMPLETED',
            incoming_shift_id: shift.id,
            completed_at: new Date(),
          },
        });
      }

      await tx.auditLog.create({
        data: {
          company_id: companyId,
          user_id: userId,
          action: 'OPEN_SHIFT',
          entity: 'PosShift',
          entity_id: shift.id,
          after_data: {
            outlet_id: ctx.outlet.id,
            terminal_id: ctx.terminal.id,
            starting_cash: dto.startingCash,
          },
        },
      });

      return shift;
    });
  }

  async getSessionSummary(companyId: string, sessionId: string) {
    const session = await this.prisma.posShift.findFirst({
      where: { id: sessionId, company_id: companyId },
    });
    if (!session) {
      throw new NotFoundException('POS session not found.');
    }

    const sales = await this.prisma.salesOrder.findMany({
      where: {
        company_id: companyId,
        pos_shift_id: sessionId,
        status: 'COMPLETED',
      },
      select: {
        id: true,
        total_amount: true,
        payment_method: true,
        payment_status: true,
      },
    });

    let grossSalesDec = new Prisma.Decimal(0);
    const paymentBreakdown: Record<string, number> = {};

    for (const s of sales) {
      const amt = new Prisma.Decimal(s.total_amount ?? 0);
      grossSalesDec = grossSalesDec.add(amt);
      if (s.payment_status === 'PAID') {
        const method = s.payment_method || 'CASH';
        paymentBreakdown[method] = new Prisma.Decimal(paymentBreakdown[method] ?? 0)
          .add(amt)
          .toNumber();
      }
    }

    return {
      sessionId: session.id,
      status: session.status,
      completeness: 'COMPLETE' as const,
      completedTransactionCount: sales.length,
      grossSales: grossSalesDec.toNumber(),
      paymentBreakdown,
      openingCash: Number(session.starting_cash),
      closingCash:
        session.ending_cash !== null && session.ending_cash !== undefined
          ? Number(session.ending_cash)
          : null,
    };
  }

  async closeShift(companyId: string, userId: string, dto: CloseShiftDto) {
    return this.prisma.$transaction(async (tx) => {
      const target = dto.sessionId
        ? await tx.posShift.findFirst({
            where: { id: dto.sessionId, company_id: companyId },
          })
        : await tx.posShift.findFirst({
            where: { company_id: companyId, user_id: userId, status: 'OPEN' },
          });

      if (!target) {
        throw new BadRequestException('No open shift found to close');
      }
      if (target.status !== 'OPEN') {
        throw new ConflictException('Shift is already closed.');
      }

      const claimed = await tx.posShift.updateMany({
        where: { id: target.id, company_id: companyId, status: 'OPEN' },
        data: {
          end_time: new Date(),
          ending_cash: new Prisma.Decimal(dto.endingCash),
          status: 'CLOSED',
          closed_by: userId,
          closure_reason: dto.closureReason,
          closing_notes: dto.closingNotes,
        },
      });
      if (claimed.count === 0) {
        throw new ConflictException('Shift was already closed concurrently.');
      }

      if (target.outlet_id) {
        const awaitingHandover = await tx.posHandover.findFirst({
          where: {
            company_id: companyId,
            outlet_id: target.outlet_id,
            from_user_id: target.user_id,
            handover_type: 'CASHIER',
            status: 'AWAITING_OUTGOING_CLOSURE',
          },
        });
        if (awaitingHandover) {
          await tx.posHandover.update({
            where: { id: awaitingHandover.id },
            data: {
              status: 'AWAITING_INCOMING_OPENING',
              outgoing_shift_id: target.id,
            },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          company_id: companyId,
          user_id: userId,
          action: 'CLOSE_SHIFT',
          entity: 'PosShift',
          entity_id: target.id,
          after_data: {
            ending_cash: dto.endingCash,
            closure_reason: dto.closureReason,
            closing_notes: dto.closingNotes,
          },
        },
      });

      return tx.posShift.findUnique({ where: { id: target.id } });
    });
  }

  async getProducts(companyId: string) {
    return this.prisma.product.findMany({
      where: { company_id: companyId, status: true, deleted_at: null },
      include: {
        category: true,
        unit: true,
        brand: true,
        warehouse_stocks: {
          include: {
            warehouse: true,
          },
        },
        images: true,
      },
      orderBy: { created_at: 'desc' },
    });
  }
}
