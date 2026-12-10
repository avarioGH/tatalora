import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SalesCompletedEvent } from '../events/sales-completed.event';
import {
  InvoicePostedEvent,
  PaymentProcessedEvent,
  PayrollPostedEvent,
  PayrollPaymentEvent,
  InventoryValuationEvent,
  ExpensePostedEvent,
  AssetCapitalizedEvent,
  AssetDepreciationPostedEvent,
  AssetDisposedEvent,
} from '../events/accounting.events';
import { GlService } from '../gl/gl.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AccountingListener {
  @OnEvent('asset.capitalized', { async: false })
  async handleAssetCapitalized(event: AssetCapitalizedEvent) {
    const tx = event.tx || this.prisma;
    if (
      await this.checkIdempotency(
        tx,
        event.companyId,
        'ASSET_CAPITALIZATION',
        event.sourceEntityId,
      )
    )
      return;

    await this.glService.createJournalEntryWithinTx(tx as any, {
      companyId: event.companyId,
      entryDate: event.occurredAt,
      referenceType: 'ASSET_CAPITALIZATION',
      referenceId: event.sourceEntityId,
      description: `Asset Capitalized (Event ${event.eventId})`,
      items: [
        {
          accountId: event.payload.assetAccountId,
          debit: event.payload.acquisitionCost,
          credit: 0,
        },
        {
          accountId: event.payload.clearingAccountId,
          debit: 0,
          credit: event.payload.acquisitionCost,
        },
      ],
    });
  }

  @OnEvent('asset.depreciation_posted', { async: false })
  async handleAssetDepreciationPosted(event: AssetDepreciationPostedEvent) {
    const tx = event.tx || this.prisma;
    // Note: Idempotency is checked on the period and asset inside the service, but we check GL idempotency here
    if (
      await this.checkIdempotency(
        tx,
        event.companyId,
        'ASSET_DEPRECIATION',
        event.sourceEntityId,
      )
    )
      return;

    await this.glService.createJournalEntryWithinTx(tx as any, {
      companyId: event.companyId,
      entryDate: event.occurredAt,
      referenceType: 'ASSET_DEPRECIATION',
      referenceId: event.sourceEntityId,
      description: `Asset Depreciation Posted for ${event.payload.period} (Event ${event.eventId})`,
      items: [
        {
          accountId: event.payload.depreciationExpenseAccountId,
          debit: event.payload.depreciationAmount,
          credit: 0,
        },
        {
          accountId: event.payload.accumulatedDepreciationAccountId,
          debit: 0,
          credit: event.payload.depreciationAmount,
        },
      ],
    });
  }

  @OnEvent('asset.disposed', { async: false })
  async handleAssetDisposed(event: AssetDisposedEvent) {
    const tx = event.tx || this.prisma;
    if (
      await this.checkIdempotency(
        tx,
        event.companyId,
        'ASSET_DISPOSAL',
        event.sourceEntityId,
      )
    )
      return;

    const items: any[] = [];
    // 1. Eliminate Accumulated Depreciation (Debit)
    if (event.payload.accumulatedDepreciation > 0) {
      items.push({
        accountId: event.payload.accumulatedDepreciationAccountId,
        debit: event.payload.accumulatedDepreciation,
        credit: 0,
      });
    }
    // 2. Recognize Proceeds (Debit)
    if (event.payload.disposalProceeds > 0) {
      items.push({
        accountId: event.payload.proceedsAccountId,
        debit: event.payload.disposalProceeds,
        credit: 0,
      });
    }
    // 3. Recognize Gain/Loss
    if (event.payload.gainLossAmount > 0) {
      if (event.payload.isGain) {
        // Gain is Credit
        items.push({
          accountId: event.payload.gainLossAccountId,
          debit: 0,
          credit: event.payload.gainLossAmount,
        });
      } else {
        // Loss is Debit
        items.push({
          accountId: event.payload.gainLossAccountId,
          debit: event.payload.gainLossAmount,
          credit: 0,
        });
      }
    }
    // 4. Eliminate Original Asset Cost (Credit)
    items.push({
      accountId: event.payload.assetAccountId,
      debit: 0,
      credit: event.payload.originalCost,
    });

    await this.glService.createJournalEntryWithinTx(tx as any, {
      companyId: event.companyId,
      entryDate: event.occurredAt,
      referenceType: 'ASSET_DISPOSAL',
      referenceId: event.sourceEntityId,
      description: `Asset Disposed (Event ${event.eventId})`,
      items: items,
    });
  }

  @OnEvent('expense.posted', { async: false })
  async handleExpensePosted(event: ExpensePostedEvent) {
    const tx = event.tx || this.prisma;
    if (
      await this.checkIdempotency(
        tx,
        event.companyId,
        'EXPENSE',
        event.sourceEntityId,
      )
    )
      return;

    const expenseAccount = await this.resolveAccount(
      tx,
      event.companyId,
      ['6-60001', '6-2001', '6001'],
      ['Beban Gaji & Tunjangan', 'Beban Operasional', 'Operational Expense'],
      'Debit',
    );
    const liabilityAccount = await this.resolveAccount(
      tx,
      event.companyId,
      ['2-20300', '2-1300', '2300'],
      ['Hutang Gaji & Upah', 'Hutang Karyawan', 'Employee Payable'],
      'Credit',
    );

    await this.glService.createJournalEntryWithinTx(tx as any, {
      companyId: event.companyId,
      userId: (event.payload as any).userId,
      entryDate: event.occurredAt,
      referenceType: 'EXPENSE',
      referenceId: event.sourceEntityId,
      description: `Employee Expense Posted (Event ${event.eventId})`,
      items: [
        {
          accountId: expenseAccount,
          debit: event.payload.totalAmount,
          credit: 0,
        },
        {
          accountId: liabilityAccount,
          debit: 0,
          credit: event.payload.totalAmount,
        },
      ],
    });
  }

  private readonly logger = new Logger(AccountingListener.name);

  constructor(
    private glService: GlService,
    private prisma: PrismaService,
  ) {}

  private async resolveAccount(
    tx: any,
    companyId: string,
    codes: string[],
    names: string[],
    expectedNormalBalance: 'Debit' | 'Credit' = 'Debit',
  ): Promise<string> {
    for (const code of codes) {
      const acc = await tx.chartOfAccount.findFirst({
        where: { company_id: companyId, account_code: code },
      });
      if (acc) return acc.id;
    }
    for (const name of names) {
      const acc = await tx.chartOfAccount.findFirst({
        where: { company_id: companyId, account_name: name },
      });
      if (acc) return acc.id;
    }

    // Create it dynamically for tests with correct normal_balance
    let act = await tx.accountType.findFirst({
      where: {
        company_id: companyId,
        normal_balance: expectedNormalBalance,
      },
    });
    if (!act) {
      act = await tx.accountType.findFirst({
        where: { normal_balance: expectedNormalBalance },
      });
    }
    if (!act) {
      act = await tx.accountType.create({
        data: {
          company_id: companyId,
          name: expectedNormalBalance === 'Credit' ? 'Kewajiban / Liabilitas' : 'Aset Lancar',
          normal_balance: expectedNormalBalance,
          code: (expectedNormalBalance === 'Credit' ? 'LIAB-' : 'ACT-') + Date.now(),
        },
      });
    }
    const newAcc = await tx.chartOfAccount.create({
      data: {
        company_id: companyId,
        account_code: codes[0],
        account_name: names[0],
        account_type_id: act.id,
      },
    });
    return newAcc.id;
  }

  private async checkIdempotency(
    tx: any,
    companyId: string,
    refType: string,
    refId: string,
  ) {
    const existing = await tx.journalEntry.findFirst({
      where: {
        company_id: companyId,
        reference_type: refType,
        reference_id: refId,
      },
    });
    if (existing) {
      this.logger.warn(
        `Journal entry already exists for ${refType} ${refId}. Skipping.`,
      );
      return true;
    }
    return false;
  }

  @OnEvent('sales.completed', { async: false })
  async handleSalesCompleted(event: SalesCompletedEvent) {
    const tx = event.tx || this.prisma;
    if (
      await this.checkIdempotency(
        tx,
        event.companyId,
        'POS',
        event.sourceEntityId,
      )
    )
      return;

    let debitAccountId: string | undefined;
    if (event.payload.cashAccountId) {
      const ca = await tx.cashAccount.findFirst({
        where: { id: event.payload.cashAccountId, company_id: event.companyId },
      });
      if (ca?.chart_of_account_id) {
        debitAccountId = ca.chart_of_account_id;
      } else if (ca) {
        debitAccountId = await this.resolveAccount(
          tx,
          event.companyId,
          event.payload.paymentMethod === 'CASH'
            ? ['1-10001', '1-1001', '1000']
            : ['1-10002', '1-1002', '1001'],
          event.payload.paymentMethod === 'CASH'
            ? ['Kas Kecil (Petty Cash)', 'Kas Utama', 'Cash']
            : ['Rekening Bank BCA', 'Bank (QRIS/EDC)', 'Bank', ca.name],
          'Debit',
        );
        await tx.cashAccount.update({
          where: { id: ca.id },
          data: { chart_of_account_id: debitAccountId },
        });
      }
    }

    if (!debitAccountId) {
      if (event.payload.paymentMethod === 'CASH') {
        debitAccountId = await this.resolveAccount(
          tx,
          event.companyId,
          ['1-10001', '1-1001', '1000'],
          ['Kas Kecil (Petty Cash)', 'Kas Utama', 'Cash'],
          'Debit',
        );
      } else {
        debitAccountId = await this.resolveAccount(
          tx,
          event.companyId,
          ['1-10002', '1-1002', '1001'],
          ['Rekening Bank BCA', 'Bank (QRIS/EDC)', 'Bank'],
          'Debit',
        );
      }
    }

    const creditAccountId = await this.resolveAccount(
      tx,
      event.companyId,
      ['4-40001', '4-40000', '4-1001', '4-1000', '4000'],
      ['Pendapatan Penjualan Produk', 'Pendapatan Penjualan', 'Penjualan', 'Pendapatan Penjualan POS', 'Sales Revenue'],
      'Credit',
    );

    const items: any[] = [];

    // Piutang account for any unpaid balance
    const arAccountId = await this.resolveAccount(
      tx,
      event.companyId,
      ['1-10100', '1-1200', '1200', '1-1004', '1102'],
      ['Piutang Usaha (AR)', 'Piutang Usaha', 'Accounts Receivable'],
      'Debit',
    );

    const totalAmount = Math.round(Number(event.payload.totalAmount || 0) * 100) / 100;
    const taxAmount = Math.round(Number(event.payload.taxAmount || 0) * 100) / 100;
    const revenueAmount = Math.round((totalAmount - taxAmount) * 100) / 100;

    const paidAmount =
      event.payload.paidAmount !== undefined
        ? Math.round(Number(event.payload.paidAmount) * 100) / 100
        : totalAmount;
    const unpaidAmount = Math.round((totalAmount - paidAmount) * 100) / 100;

    if (paidAmount > 0) {
      items.push({
        accountId: debitAccountId,
        debit: paidAmount,
        credit: 0,
      });
    }

    if (unpaidAmount > 0.005) {
      items.push({
        accountId: arAccountId,
        debit: unpaidAmount,
        credit: 0,
      });
    }

    if (revenueAmount > 0) {
      items.push({
        accountId: creditAccountId,
        debit: 0,
        credit: revenueAmount,
      });
    }

    if (taxAmount > 0.005) {
      const outputTaxAccountId = await this.resolveAccount(
        tx,
        event.companyId,
        ['2-20500', '2-20200'],
        ['PPN Keluaran', 'Hutang PPN Keluaran'],
        'Credit',
      );
      items.push({
        accountId: outputTaxAccountId,
        debit: 0,
        credit: taxAmount,
      });
    }

    await this.glService.createJournalEntryWithinTx(tx as any, {
      companyId: event.companyId,
      userId: event.payload.userId,
      entryDate: event.occurredAt,
      referenceType: 'POS',
      referenceId: event.sourceEntityId,
      description: `Penjualan POS (Event ${event.eventId})`,
      items: items,
    });
  }

  @OnEvent('invoice.posted', { async: false })
  async handleInvoicePosted(event: InvoicePostedEvent) {
    const tx = event.tx || this.prisma;
    if (
      await this.checkIdempotency(
        tx,
        event.companyId,
        event.payload.type,
        event.sourceEntityId,
      )
    )
      return;

    const actorUserId = (event.payload as any).userId;
    const totalAmt = Math.round(Number(event.payload.totalAmount || 0) * 100) / 100;
    const taxAmt = Math.round(Number((event.payload as any).taxAmount || 0) * 100) / 100;

    if (event.payload.type === 'SALES_INVOICE') {
      const debitAccount = await this.resolveAccount(
        tx,
        event.companyId,
        ['1-10100', '1-1200', '1200', '1-1004'],
        ['Piutang Usaha (AR)', 'Piutang Usaha', 'Accounts Receivable'],
        'Debit',
      );
      const creditAccount = await this.resolveAccount(
        tx,
        event.companyId,
        ['4-40001', '4-40000', '4-1000', '4000'],
        ['Pendapatan Penjualan Produk', 'Pendapatan Penjualan', 'Sales Revenue'],
        'Credit',
      );

      const revAmt = Math.round((totalAmt - taxAmt) * 100) / 100;
      const items: any[] = [
        {
          accountId: debitAccount,
          debit: totalAmt,
          credit: 0,
        },
        {
          accountId: creditAccount,
          debit: 0,
          credit: revAmt,
        },
      ];

      if (taxAmt > 0.005) {
        const outputTaxAccount = await this.resolveAccount(
          tx,
          event.companyId,
          ['2-20500', '2-20200'],
          ['PPN Keluaran', 'Hutang PPN Keluaran'],
          'Credit',
        );
        items.push({
          accountId: outputTaxAccount,
          debit: 0,
          credit: taxAmt,
        });
      }

      await this.glService.createJournalEntryWithinTx(tx as any, {
        companyId: event.companyId,
        userId: actorUserId,
        entryDate: event.occurredAt,
        referenceType: event.payload.type,
        referenceId: event.sourceEntityId,
        description: `Sales Invoice Posting (Event ${event.eventId})`,
        items,
      });
    } else if (event.payload.type === 'SALES_RETURN_REVENUE') {
      const arAccount = await this.resolveAccount(
        tx,
        event.companyId,
        ['1-10100', '1-1200', '1200'],
        ['Piutang Usaha (AR)', 'Piutang Usaha', 'Accounts Receivable'],
        'Debit',
      );
      const salesReturnAccount = await this.resolveAccount(
        tx,
        event.companyId,
        ['4-40200', '4-1100', '4100', '4-40001', '4-1000', '4000'],
        ['Retur Penjualan', 'Sales Return', 'Pendapatan Penjualan Produk'],
        'Debit',
      );

      await this.glService.createJournalEntryWithinTx(tx as any, {
        companyId: event.companyId,
        userId: actorUserId,
        entryDate: event.occurredAt,
        referenceType: event.payload.type,
        referenceId: event.sourceEntityId,
        description: `Sales Return Revenue Reversal`,
        items: [
          { accountId: salesReturnAccount, debit: totalAmt, credit: 0 },
          { accountId: arAccount, debit: 0, credit: totalAmt },
        ],
      });
    } else if (event.payload.type === 'SALES_RETURN_REVENUE_REVERSAL') {
      const arAccount = await this.resolveAccount(
        tx,
        event.companyId,
        ['1-10100', '1-1200', '1200'],
        ['Piutang Usaha (AR)', 'Piutang Usaha', 'Accounts Receivable'],
        'Debit',
      );
      const salesReturnAccount = await this.resolveAccount(
        tx,
        event.companyId,
        ['4-40200', '4-1100', '4100', '4-40001', '4-1000', '4000'],
        ['Retur Penjualan', 'Sales Return', 'Pendapatan Penjualan Produk'],
        'Debit',
      );

      await this.glService.createJournalEntryWithinTx(tx as any, {
        companyId: event.companyId,
        userId: actorUserId,
        entryDate: event.occurredAt,
        referenceType: event.payload.type,
        referenceId: event.sourceEntityId,
        description: `Sales Return Revenue Reversal Void`,
        items: [
          { accountId: arAccount, debit: totalAmt, credit: 0 },
          { accountId: salesReturnAccount, debit: 0, credit: totalAmt },
        ],
      });
    } else if (event.payload.type === 'VENDOR_BILL') {
      const debitAccount = await this.resolveAccount(
        tx,
        event.companyId,
        ['1-10200', '1-1300', '1300'],
        ['Persediaan Barang', 'Inventory Asset', 'Pembelian'],
        'Debit',
      );
      const creditAccount = await this.resolveAccount(
        tx,
        event.companyId,
        ['2-20100', '2-1100', '2100'],
        ['Hutang Usaha (AP)', 'Hutang Usaha', 'Accounts Payable'],
        'Credit',
      );

      const invAmt = Math.round((totalAmt - taxAmt) * 100) / 100;
      const items: any[] = [
        {
          accountId: debitAccount,
          debit: invAmt,
          credit: 0,
        },
        {
          accountId: creditAccount,
          debit: 0,
          credit: totalAmt,
        },
      ];

      if (taxAmt > 0.005) {
        const inputTaxAccount = await this.resolveAccount(
          tx,
          event.companyId,
          ['1-10500', '1-10300'],
          ['PPN Masukan'],
          'Debit',
        );
        items.push({
          accountId: inputTaxAccount,
          debit: taxAmt,
          credit: 0,
        });
      }

      await this.glService.createJournalEntryWithinTx(tx as any, {
        companyId: event.companyId,
        userId: actorUserId,
        entryDate: event.occurredAt,
        referenceType: event.payload.type,
        referenceId: event.sourceEntityId,
        description: `Vendor Bill Posting (Event ${event.eventId})`,
        items,
      });
    }
  }

  @OnEvent('payment.processed', { async: false })
  async handlePaymentProcessed(event: PaymentProcessedEvent) {
    const tx = event.tx || this.prisma;
    const refType =
      event.payload.referenceType ||
      (event.payload.type === 'CUSTOMER_DEPOSIT'
        ? 'PAYMENT_DEPOSIT'
        : event.payload.type === 'PAYABLE'
          ? 'PAYMENT_AP'
          : 'PAYMENT_AR');

    // Idempotency check matching exact referenceType and referenceId written to JournalEntry
    if (
      await this.checkIdempotency(
        tx,
        event.companyId,
        refType,
        event.sourceEntityId,
      )
    )
      return;

    const actorUserId = (event.payload as any).userId;

    const cashAccount = await tx.cashAccount.findFirst({
      where: { id: event.payload.accountId },
    });
    if (!cashAccount) throw new BadRequestException('CashAccount not found');

    let bankAccountGl = cashAccount.chart_of_account_id;
    if (!bankAccountGl) {
      bankAccountGl = await this.resolveAccount(
        tx,
        event.companyId,
        cashAccount.account_type === 'Cash'
          ? ['1-10001', '1-1001', '1000']
          : ['1-10002', '1-1002', '1001'],
        ['Kas Kecil (Petty Cash)', 'Rekening Bank BCA', 'Kas Utama', 'Bank', cashAccount.name],
        'Debit',
      );
      // Persist the unambiguous resolved CoA mapping to CashAccount
      await tx.cashAccount.update({
        where: { id: cashAccount.id },
        data: { chart_of_account_id: bankAccountGl },
      });
    }

    if (event.payload.type === 'CUSTOMER_DEPOSIT') {
      const depositAccount = await this.resolveAccount(
        tx,
        event.companyId,
        ['2-20400', '2-1200', '2105', '2200'],
        ['Uang Muka Penjualan', 'Customer Deposit', 'Customer Advance'],
        'Credit',
      );
      await this.glService.createJournalEntryWithinTx(tx as any, {
        companyId: event.companyId,
        userId: actorUserId,
        entryDate: event.occurredAt,
        referenceType: 'PAYMENT_DEPOSIT',
        referenceId: event.sourceEntityId,
        description: `Customer Deposit Received (Event ${event.eventId})`,
        items: [
          { accountId: bankAccountGl, debit: event.payload.amount, credit: 0 },
          { accountId: depositAccount, debit: 0, credit: event.payload.amount },
        ],
      });
    } else if (event.payload.type === 'RECEIVABLE') {
      const arAccount = await this.resolveAccount(
        tx,
        event.companyId,
        ['1-10100', '1-1200', '1200'],
        ['Piutang Usaha (AR)', 'Piutang Usaha', 'Accounts Receivable'],
        'Debit',
      );
      await this.glService.createJournalEntryWithinTx(tx as any, {
        companyId: event.companyId,
        userId: actorUserId,
        entryDate: event.occurredAt,
        referenceType: 'PAYMENT_AR',
        referenceId: event.sourceEntityId,
        description: `AR Payment Received (Event ${event.eventId})`,
        items: [
          { accountId: bankAccountGl, debit: event.payload.amount, credit: 0 },
          { accountId: arAccount, debit: 0, credit: event.payload.amount },
        ],
      });
    } else if (event.payload.type === 'PAYABLE') {
      const apAccount = await this.resolveAccount(
        tx,
        event.companyId,
        ['2-20100', '2-1100', '2100'],
        ['Hutang Usaha (AP)', 'Hutang Usaha', 'Accounts Payable'],
        'Credit',
      );
      await this.glService.createJournalEntryWithinTx(tx as any, {
        companyId: event.companyId,
        userId: actorUserId,
        entryDate: event.occurredAt,
        referenceType: 'PAYMENT_AP',
        referenceId: event.sourceEntityId,
        description: `AP Payment Sent (Event ${event.eventId})`,
        items: [
          { accountId: apAccount, debit: event.payload.amount, credit: 0 },
          { accountId: bankAccountGl, debit: 0, credit: event.payload.amount },
        ],
      });
    }
  }

  @OnEvent('payroll.posted', { async: false })
  async handlePayrollPosted(event: PayrollPostedEvent) {
    const tx = event.tx || this.prisma;
    if (
      await this.checkIdempotency(
        tx,
        event.companyId,
        'PAYROLL',
        event.sourceEntityId,
      )
    )
      return;

    const expenseAccount = await this.resolveAccount(
      tx,
      event.companyId,
      ['6-60001', '6-1001', '6000'],
      ['Beban Gaji & Tunjangan', 'Beban Gaji', 'Salary Expense'],
      'Debit',
    );
    const liabilityAccount = await this.resolveAccount(
      tx,
      event.companyId,
      ['2-20300', '2-1200', '2200'],
      ['Hutang Gaji & Upah', 'Hutang Gaji', 'Salary Payable'],
      'Credit',
    );

    await this.glService.createJournalEntryWithinTx(tx as any, {
      companyId: event.companyId,
      userId: (event.payload as any).userId,
      entryDate: event.occurredAt,
      referenceType: 'PAYROLL',
      referenceId: event.sourceEntityId,
      description: `Payroll Posted for ${event.payload.period} (Event ${event.eventId})`,
      items: [
        {
          accountId: expenseAccount,
          debit: event.payload.netSalary,
          credit: 0,
        },
        {
          accountId: liabilityAccount,
          debit: 0,
          credit: event.payload.netSalary,
        },
      ],
    });
  }

  @OnEvent('payroll.payment', { async: false })
  async handlePayrollPayment(event: PayrollPaymentEvent) {
    const tx = event.tx || this.prisma;
    if (
      await this.checkIdempotency(
        tx,
        event.companyId,
        'PAYROLL_PAYMENT',
        event.sourceEntityId,
      )
    )
      return;

    const liabilityAccount = await this.resolveAccount(
      tx,
      event.companyId,
      ['2-20300', '2-1200', '2200'],
      ['Hutang Gaji & Upah', 'Hutang Gaji', 'Salary Payable'],
      'Credit',
    );
    const cashAccountEntity = await tx.cashAccount.findFirst({
      where: { company_id: event.companyId },
    });
    const cashAccount =
      cashAccountEntity && cashAccountEntity.chart_of_account_id
        ? cashAccountEntity.chart_of_account_id
        : await this.resolveAccount(
            tx,
            event.companyId,
            ['1-10001', '1-10002', '1-1001', '1000', '1-1002', '1001'],
            ['Kas Kecil (Petty Cash)', 'Rekening Bank BCA', 'Kas Utama', 'Bank'],
            'Debit',
          );

    await this.glService.createJournalEntryWithinTx(tx as any, {
      companyId: event.companyId,
      userId: (event.payload as any).userId,
      entryDate: event.occurredAt,
      referenceType: 'PAYROLL_PAYMENT',
      referenceId: event.sourceEntityId,
      description: `Payroll Payment (Event ${event.eventId})`,
      items: [
        { accountId: liabilityAccount, debit: event.payload.amount, credit: 0 },
        { accountId: cashAccount, debit: 0, credit: event.payload.amount },
      ],
    });
  }

  @OnEvent('inventory.valuation', { async: false })
  async handleInventoryValuation(event: InventoryValuationEvent) {
    try {
      const tx = event.tx || this.prisma;
      if (
        await this.checkIdempotency(
          tx,
          event.companyId,
          event.payload.type,
          event.sourceEntityId,
        )
      )
        return;

      const inventoryAsset = await this.resolveAccount(
        tx,
        event.companyId,
        ['1-10200', '1-1300', '1300'],
        ['Persediaan Barang', 'Inventory Asset'],
        'Debit',
      );

      let debitAccount: string = '';
      let creditAccount: string = '';

      if (event.payload.type === 'COGS') {
        const cogsAccount = await this.resolveAccount(
          tx,
          event.companyId,
          ['5-50000', '5-50001', '5-1000', '5000'],
          ['Beban Pokok Pendapatan', 'Beban Pokok Penjualan (HPP)', 'Harga Pokok Penjualan', 'COGS'],
          'Debit',
        );
        debitAccount = cogsAccount;
        creditAccount = inventoryAsset;
      } else if (event.payload.type === 'SALES_RETURN_COGS') {
        const cogsAccount = await this.resolveAccount(
          tx,
          event.companyId,
          ['5-50000', '5-50001', '5-1000', '5000'],
          ['Beban Pokok Pendapatan', 'Beban Pokok Penjualan (HPP)', 'Harga Pokok Penjualan', 'COGS'],
          'Debit',
        );
        debitAccount = inventoryAsset; // Dr Inventory
        creditAccount = cogsAccount; // Cr COGS
      } else if (event.payload.type === 'SALES_RETURN_COGS_REVERSAL') {
        const cogsAccount = await this.resolveAccount(
          tx,
          event.companyId,
          ['5-50000', '5-50001', '5-1000', '5000'],
          ['Beban Pokok Pendapatan', 'Beban Pokok Penjualan (HPP)', 'Harga Pokok Penjualan', 'COGS'],
          'Debit',
        );
        debitAccount = cogsAccount; // Dr COGS
        creditAccount = inventoryAsset; // Cr Inventory
      } else if (event.payload.type === 'MANUFACTURING_CONSUMPTION') {
        const wipAccount = await this.resolveAccount(
          tx,
          event.companyId,
          ['1-10202', '1-1400', '1400', 'WIP'],
          ['Persediaan Barang Dalam Proses (WIP)', 'Barang Dalam Proses', 'WIP', 'Work In Progress'],
          'Debit',
        );
        debitAccount = wipAccount;
        creditAccount = inventoryAsset;
      } else if (event.payload.type === 'MANUFACTURING_PRODUCTION') {
        const wipAccount = await this.resolveAccount(
          tx,
          event.companyId,
          ['1-10202', '1-1400', '1400', 'WIP'],
          ['Persediaan Barang Dalam Proses (WIP)', 'Barang Dalam Proses', 'WIP', 'Work In Progress'],
          'Debit',
        );
        debitAccount = inventoryAsset;
        creditAccount = wipAccount;
      } else if (event.payload.type === 'ADJUSTMENT_LOSS') {
        const lossAccount = await this.resolveAccount(
          tx,
          event.companyId,
          ['8-80100', '6-60216', '6-2000', '6200'],
          [
            'Penyesuaian Persediaan',
            'Pengeluaran Barang Rusak',
            'Beban Penyesuaian Persediaan',
            'Inventory Loss',
            'Beban Persediaan',
          ],
          'Debit',
        );
        debitAccount = lossAccount;
        creditAccount = inventoryAsset;
      } else if (event.payload.type === 'ADJUSTMENT_GAIN') {
        const gainAccount = await this.resolveAccount(
          tx,
          event.companyId,
          ['8-80100', '4-2000', '4200'],
          ['Penyesuaian Persediaan', 'Pendapatan Penyesuaian', 'Inventory Gain'],
          'Credit',
        );
        debitAccount = inventoryAsset;
        creditAccount = gainAccount;
      } else if (event.payload.type === 'DISPOSAL_LOSS') {
        const disposalLossAccount = await this.resolveAccount(
          tx,
          event.companyId,
          ['6-60216', '6150', '6000', '6100'],
          ['Pengeluaran Barang Rusak', 'Inventory Disposal Loss', 'Waste Expense', 'Stock Adjustment Loss'],
          'Debit',
        );
        debitAccount = disposalLossAccount;
        creditAccount = inventoryAsset;
      } else if (event.payload.type === 'DISPOSAL_LOSS_REVERSAL') {
        const disposalLossAccount = await this.resolveAccount(
          tx,
          event.companyId,
          ['6-60216', '6150', '6000', '6100'],
          ['Pengeluaran Barang Rusak', 'Inventory Disposal Loss', 'Waste Expense', 'Stock Adjustment Loss'],
          'Debit',
        );
        debitAccount = inventoryAsset;
        creditAccount = disposalLossAccount;
      } else if (event.payload.type === 'PURCHASE_RETURN') {
        const apAccount = await this.resolveAccount(
          tx,
          event.companyId,
          ['2-20100', '2-1100', '2100'],
          ['Hutang Usaha (AP)', 'Hutang Usaha', 'Accounts Payable'],
          'Credit',
        );
        debitAccount = apAccount;
        creditAccount = inventoryAsset;
      } else if (event.payload.type === 'PURCHASE_RETURN_REVERSAL') {
        const apAccount = await this.resolveAccount(
          tx,
          event.companyId,
          ['2-20100', '2-1100', '2100'],
          ['Hutang Usaha (AP)', 'Hutang Usaha', 'Accounts Payable'],
          'Credit',
        );
        debitAccount = inventoryAsset;
        creditAccount = apAccount;
      } else if (event.payload.type === 'GOODS_RECEIPT') {
        this.logger.log(
          'Goods Receipt skipped for GL because Vendor Bill handles AP/Inventory Asset recognition.',
        );
        return;
      }

      await this.glService.createJournalEntryWithinTx(tx as any, {
        companyId: event.companyId,
        userId: (event.payload as any).userId,
        entryDate: event.occurredAt,
        referenceType: event.payload.type,
        referenceId: event.sourceEntityId,
        description:
          event.payload.description ||
          `Inventory Valuation (Event ${event.eventId})`,
        items: [
          {
            accountId: debitAccount,
            debit: event.payload.totalValue,
            credit: 0,
          },
          {
            accountId: creditAccount,
            debit: 0,
            credit: event.payload.totalValue,
          },
        ],
      });
    } catch (e) {
      this.logger.error('Inventory valuation event error', e as any);
      throw e;
    }
  }
}
