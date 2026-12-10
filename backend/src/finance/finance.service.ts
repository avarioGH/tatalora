import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GlService } from '../gl/gl.service';

export interface FinanceTransactionDto {
  companyId: string;
  cashAccountId: string;
  transactionNo: string;
  transactionDate: Date;
  description?: string;
  amount: number;
  categoryId: string; // for simplicity, one category per transaction
  userId: string;
  // For GL double entry mapping:
  debitAccountId: string;
  creditAccountId: string;
}

@Injectable()
export class FinanceService {
  constructor(
    private prisma: PrismaService,
    private glService: GlService,
  ) {}

  async getCategories(companyId: string) {
    let categories = await this.prisma.financeCategory.findMany({
      where: { company_id: companyId },
      orderBy: { name: 'asc' },
    });

    if (categories.length === 0) {
      const defaultCats = [
        { name: 'Beban Operasional & Kantor', type: 'EXPENSE' },
        { name: 'Beban Gaji & Upah Karyawan', type: 'EXPENSE' },
        { name: 'Beban Listrik, Air & Utilitas', type: 'EXPENSE' },
        { name: 'Beban Sewa & Pemeliharaan Gedung', type: 'EXPENSE' },
        { name: 'Beban Transportasi, Logistik & Pengiriman', type: 'EXPENSE' },
        { name: 'Beban Pemasaran, Iklan & Promosi', type: 'EXPENSE' },
        { name: 'Beban Bahan Kemasan & Es Pendingin', type: 'EXPENSE' },
        { name: 'Beban Pokok Penjualan (HPP)', type: 'EXPENSE' },
        { name: 'Pendapatan Penjualan Ikan & Seafood', type: 'INCOME' },
        { name: 'Pendapatan Operasional Lainnya', type: 'INCOME' },
      ];
      for (const cat of defaultCats) {
        await this.prisma.financeCategory.create({
          data: {
            company_id: companyId,
            name: cat.name,
            type: cat.type,
            status: true,
          },
        }).catch(() => null);
      }
      categories = await this.prisma.financeCategory.findMany({
        where: { company_id: companyId },
        orderBy: { name: 'asc' },
      });
    }

    return categories;
  }

  async createCashIn(data: FinanceTransactionDto) {
    return this.prisma.$transaction(async (tx) => {
      // Auto-resolve missing accounts
      let cashAccountId = data.cashAccountId;
      if (!cashAccountId) {
        let account = await tx.cashAccount.findFirst({
          where: { company_id: data.companyId, name: 'Kas Utama' },
        });
        if (!account) {
          account = await tx.cashAccount.create({
            data: {
              company_id: data.companyId,
              code: 'CASH-001',
              name: 'Kas Utama',
              account_type: 'Cash',
            },
          });
        }
        cashAccountId = account.id;
      }

      let debitId = data.debitAccountId;
      let creditId = data.creditAccountId;
      if (!debitId || !creditId) {
        // GL Posting is skipped if accounts are not provided to avoid complex schema dependency here
      }

      let catId = data.categoryId;
      if (!catId) {
        let cat = await tx.financeCategory.findFirst({
          where: { company_id: data.companyId, name: 'General' },
        });
        if (!cat)
          cat = await tx.financeCategory.create({
            data: {
              company_id: data.companyId,
              name: 'General',
              type: 'INCOME',
            },
          });
        catId = cat.id;
      }
      // 1. Create Immutable Transaction Header & Item
      const transaction = await tx.financeTransaction.create({
        data: {
          company_id: data.companyId,
          transaction_no: data.transactionNo,
          transaction_type: 'Cash In',
          cash_account_id: cashAccountId,
          transaction_date: data.transactionDate,
          status: 'Approved', // Langsung approved untuk demo immutable
          description: data.description,
          total_amount: data.amount,
          created_by: data.userId,
          approved_by: data.userId,
          approved_at: new Date(),
          items: {
            create: [
              {
                category_id: catId,
                amount: data.amount,
                description: data.description,
              },
            ],
          },
        },
      });

      // 2. Link / resolve CashAccount COA & Post GL Double Entry (avoiding double CashAccount balance updates)
      let accountRecord = await tx.cashAccount.findUnique({
        where: { id: cashAccountId },
      });

      if (accountRecord && !accountRecord.chart_of_account_id) {
        const coaMatch = await tx.chartOfAccount.findFirst({
          where: {
            company_id: data.companyId,
            account_code: {
              in:
                accountRecord.account_type === 'Cash'
                  ? ['1-10001', '1-1001', '1000']
                  : ['1-10002', '1-1002', '1001'],
            },
          },
        });
        if (coaMatch) {
          accountRecord = await tx.cashAccount.update({
            where: { id: cashAccountId },
            data: { chart_of_account_id: coaMatch.id },
          });
        }
      }

      if (!creditId) {
        const defaultIncomeCoa = await tx.chartOfAccount.findFirst({
          where: {
            company_id: data.companyId,
            account_code: { in: ['7-70099', '8-80001', '4-40001'] },
          },
        });
        if (defaultIncomeCoa) creditId = defaultIncomeCoa.id;
      }

      if (accountRecord?.chart_of_account_id && creditId) {
        debitId = debitId || accountRecord.chart_of_account_id;
        await this.glService.createJournalEntryWithinTx(tx as any, {
          companyId: data.companyId,
          userId: data.userId,
          entryDate: data.transactionDate,
          referenceType: 'FINANCE',
          referenceId: transaction.id,
          description: `Cash In: ${data.description || data.transactionNo}`,
          items: [
            { accountId: debitId, debit: data.amount, credit: 0 },
            { accountId: creditId, debit: 0, credit: data.amount },
          ],
        });
      }

      // Only manually adjust CashAccount.current_balance if GL did not already update it via chart_of_account_id
      const glUpdatedCash =
        Boolean(accountRecord?.chart_of_account_id) &&
        Boolean(creditId) &&
        debitId === accountRecord?.chart_of_account_id;
      if (!glUpdatedCash) {
        await tx.cashAccount.update({
          where: { id: cashAccountId },
          data: { current_balance: { increment: data.amount } },
        });
      }

      // 3. Audit Log
      await tx.auditLog.create({
        data: {
          company_id: data.companyId,
          user_id: data.userId,
          action: 'CREATE_APPROVED',
          entity: 'FinanceTransaction_CashIn',
          entity_id: transaction.id,
        },
      });

      return transaction;
    });
  }

  async createCashOut(data: FinanceTransactionDto) {
    return this.prisma.$transaction(async (tx) => {
      // Auto-resolve missing accounts
      let cashAccountId = data.cashAccountId;
      if (!cashAccountId) {
        let account = await tx.cashAccount.findFirst({
          where: { company_id: data.companyId, name: 'Kas Utama' },
        });
        if (!account) {
          account = await tx.cashAccount.create({
            data: {
              company_id: data.companyId,
              code: 'CASH-001',
              name: 'Kas Utama',
              account_type: 'Cash',
            },
          });
        }
        cashAccountId = account.id;
      }

      let debitId = data.debitAccountId;
      let creditId = data.creditAccountId;
      if (!debitId || !creditId) {
        // GL Posting is skipped if accounts are not provided
      }

      let catId = data.categoryId;
      if (!catId) {
        let cat = await tx.financeCategory.findFirst({
          where: { company_id: data.companyId, name: 'General Expense' },
        });
        if (!cat)
          cat = await tx.financeCategory.create({
            data: {
              company_id: data.companyId,
              name: 'General Expense',
              type: 'EXPENSE',
            },
          });
        catId = cat.id;
      }

      // Validasi Saldo (Opsional: log warning jika saldo tidak mencukupi agar operasional bisnis tetap dapat berjalan)
      const account = await tx.cashAccount.findUnique({
        where: { id: cashAccountId },
      });
      if (!account) {
        throw new BadRequestException('Akun kas/bank tidak ditemukan');
      }

      // 1. Create Transaction
      const transaction = await tx.financeTransaction.create({
        data: {
          company_id: data.companyId,
          transaction_no: data.transactionNo,
          transaction_type: 'Cash Out',
          cash_account_id: cashAccountId,
          transaction_date: data.transactionDate,
          status: 'Approved',
          description: data.description,
          total_amount: data.amount,
          created_by: data.userId,
          approved_by: data.userId,
          approved_at: new Date(),
          items: {
            create: [
              {
                category_id: catId,
                amount: data.amount,
                description: data.description,
              },
            ],
          },
        },
      });

      // 2. GL Double Entry (only update CashAccount manually if GL does not already update mapped COA)
      let accountRecord = await tx.cashAccount.findUnique({
        where: { id: cashAccountId },
      });

      if (accountRecord && !accountRecord.chart_of_account_id) {
        const coaMatch = await tx.chartOfAccount.findFirst({
          where: {
            company_id: data.companyId,
            account_code: {
              in:
                accountRecord.account_type === 'Cash'
                  ? ['1-10001', '1-1001', '1000']
                  : ['1-10002', '1-1002', '1001'],
            },
          },
        });
        if (coaMatch) {
          accountRecord = await tx.cashAccount.update({
            where: { id: cashAccountId },
            data: { chart_of_account_id: coaMatch.id },
          });
        }
      }

      if (!debitId) {
        const defaultExpenseCoa = await tx.chartOfAccount.findFirst({
          where: {
            company_id: data.companyId,
            account_code: { in: ['6-60001', '6-2001', '6001', '6-60004'] },
          },
        });
        if (defaultExpenseCoa) debitId = defaultExpenseCoa.id;
      }

      if (accountRecord?.chart_of_account_id && debitId) {
        creditId = creditId || accountRecord.chart_of_account_id;
        await this.glService.createJournalEntryWithinTx(tx as any, {
          companyId: data.companyId,
          userId: data.userId,
          entryDate: data.transactionDate,
          referenceType: 'FINANCE',
          referenceId: transaction.id,
          description: `Cash Out: ${data.description || data.transactionNo}`,
          items: [
            { accountId: debitId, debit: data.amount, credit: 0 },
            { accountId: creditId, debit: 0, credit: data.amount },
          ],
        });
      }

      const glUpdatedCash =
        Boolean(accountRecord?.chart_of_account_id) &&
        Boolean(debitId) &&
        creditId === accountRecord?.chart_of_account_id;
      if (!glUpdatedCash) {
        await tx.cashAccount.update({
          where: { id: cashAccountId },
          data: { current_balance: { decrement: data.amount } },
        });
      }

      return transaction;
    });
  }

  async reverseTransaction(
    originalTxId: string,
    userId: string,
    reverseTxNo: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const originalTx = await tx.financeTransaction.findUnique({
        where: { id: originalTxId },
        include: { items: true },
      });

      if (!originalTx || originalTx.status !== 'Approved') {
        throw new BadRequestException('Can only reverse approved transactions');
      }

      // 1. Create Reversal Transaction
      const reversalType =
        originalTx.transaction_type === 'Cash In' ? 'Cash Out' : 'Cash In';

      const reversedTx = await tx.financeTransaction.create({
        data: {
          company_id: originalTx.company_id,
          transaction_no: reverseTxNo,
          transaction_type: reversalType,
          cash_account_id: originalTx.cash_account_id,
          reference_type: 'REVERSAL',
          reference_id: originalTx.id,
          transaction_date: new Date(),
          status: 'Reversed', // Flagging as reversed
          description: `Reversal of ${originalTx.transaction_no}`,
          total_amount: originalTx.total_amount,
          created_by: userId,
          approved_by: userId,
          approved_at: new Date(),
          items: {
            create: originalTx.items.map((item) => ({
              category_id: item.category_id,
              amount: item.amount,
              description: `Reversal: ${item.description}`,
            })),
          },
        },
      });

      // 2. Mark Original as Reversed
      await tx.financeTransaction.update({
        where: { id: originalTx.id },
        data: { status: 'Reversed' },
      });

      // Note: A full GL Reversal would also fetch the original JournalEntry and flip Debit/Credit here.
      // 4. Audit Log
      await tx.auditLog.create({
        data: {
          company_id: originalTx.company_id,
          user_id: userId,
          action: 'REVERSE_TRANSACTION',
          entity: 'FinanceTransaction',
          entity_id: reversedTx.id,
          before_data: originalTx as any,
          after_data: reversedTx as any,
        },
      });

      return reversedTx;
    });
  }

  // --- FINANCIAL REPORTS AGGREGATION ---

  async getProfitLossReport(companyId: string, startDate?: Date, endDate?: Date) {
    const whereCondition: any = {
      journal_entry: { company_id: companyId, status: { in: ['Posted', 'Reversed'] } },
    };
    if (startDate || endDate) {
      whereCondition.journal_entry.journal_date = {};
      if (startDate) whereCondition.journal_entry.journal_date.gte = startDate;
      if (endDate) whereCondition.journal_entry.journal_date.lte = endDate;
    }

    const items = await this.prisma.journalEntryItem.findMany({
      where: whereCondition,
      include: { account: { include: { account_type: true } } },
    });

    const categories = {
      revenue: new Map<string, number>(),
      contraRevenue: new Map<string, number>(),
      cogs: new Map<string, number>(),
      operatingExpenses: new Map<string, number>(),
      otherIncome: new Map<string, number>(),
      otherExpenses: new Map<string, number>(),
    };

    let totalRevenue = 0;
    let totalContraRevenue = 0;
    let totalCogs = 0;
    let totalOperatingExpenses = 0;
    let totalOtherIncome = 0;
    let totalOtherExpenses = 0;

    items.forEach((item) => {
      if (!item.account) return;

      const typeCode = (item.account.account_type?.code || '').toUpperCase();
      const typeName = (item.account.account_type?.name || '').toUpperCase();
      const accountName = item.account.account_name || '';
      const accountCode = item.account.account_code || '';
      
      const normalBalance = item.account.account_type?.normal_balance?.toUpperCase() === 'CREDIT' ? 'CREDIT' : 'DEBIT';
      const netAmount = normalBalance === 'CREDIT' ? (item.credit - item.debit) : (item.debit - item.credit);

      const isCogs =
        accountCode.startsWith('5') ||
        typeCode.startsWith('5') ||
        typeName.includes('HPP') ||
        typeName.includes('BEBAN POKOK') ||
        typeName.includes('COGS');
      const isOtherIncome =
        !isCogs &&
        (accountCode.startsWith('7') ||
          typeName.includes('PENDAPATAN LAIN') ||
          (accountCode.startsWith('8') && normalBalance === 'CREDIT'));
      const isRevenue =
        !isCogs &&
        !isOtherIncome &&
        (accountCode.startsWith('4') ||
          typeCode.startsWith('4') ||
          (!typeName.includes('BEBAN') && typeName.includes('PENDAPATAN')) ||
          typeName.includes('REVENUE'));
      const isExpense =
        !isCogs &&
        !isOtherIncome &&
        !isRevenue &&
        (accountCode.startsWith('6') ||
          accountCode.startsWith('8') ||
          accountCode.startsWith('9') ||
          typeCode.startsWith('6') ||
          typeCode.startsWith('9') ||
          typeName.includes('BEBAN'));

      if (isCogs) {
        categories.cogs.set(accountName, (categories.cogs.get(accountName) || 0) + netAmount);
        totalCogs += netAmount;
      } else if (isOtherIncome) {
        categories.otherIncome.set(accountName, (categories.otherIncome.get(accountName) || 0) + netAmount);
        totalOtherIncome += netAmount;
      } else if (isRevenue) {
        if (typeName.includes('CONTRA') || accountName.toUpperCase().includes('RETUR') || accountName.toUpperCase().includes('DISKON')) {
          const contraAmount = Number(item.debit || 0) - Number(item.credit || 0);
          categories.contraRevenue.set(accountName, (categories.contraRevenue.get(accountName) || 0) + contraAmount);
          totalContraRevenue += contraAmount;
        } else {
          categories.revenue.set(accountName, (categories.revenue.get(accountName) || 0) + netAmount);
          totalRevenue += netAmount;
        }
      } else if (isExpense) {
        if (typeCode.includes('OTHER') || accountCode.startsWith('8') || accountCode.startsWith('9') || typeName.includes('LAINNYA')) {
          categories.otherExpenses.set(accountName, (categories.otherExpenses.get(accountName) || 0) + netAmount);
          totalOtherExpenses += netAmount;
        } else {
          categories.operatingExpenses.set(accountName, (categories.operatingExpenses.get(accountName) || 0) + netAmount);
          totalOperatingExpenses += netAmount;
        }
      }
    });

    const netRevenue = totalRevenue - totalContraRevenue;
    const grossProfit = netRevenue - totalCogs;
    const netProfit = grossProfit - totalOperatingExpenses + totalOtherIncome - totalOtherExpenses;

    const mapToArray = (map: Map<string, number>) => Array.from(map.entries()).map(([name, amount]) => ({ name, amount }));

    return {
      revenue: mapToArray(categories.revenue),
      contraRevenue: mapToArray(categories.contraRevenue),
      cogs: mapToArray(categories.cogs),
      operatingExpenses: mapToArray(categories.operatingExpenses),
      otherIncome: mapToArray(categories.otherIncome),
      otherExpenses: mapToArray(categories.otherExpenses),
      totalRevenue,
      totalContraRevenue,
      netRevenue,
      totalCogs,
      grossProfit,
      totalOperatingExpenses,
      totalOtherIncome,
      totalOtherExpenses,
      netProfit,
    };
  }


  async getCashFlowReport(companyId: string) {
    const transactions = await this.prisma.financeTransaction.findMany({
      where: {
        company_id: companyId,
        status: { in: ['Approved', 'COMPLETED'] },
      },
      orderBy: { transaction_date: 'asc' },
    });

    let totalInflow = 0;
    let totalOutflow = 0;
    const cashInflows: any[] = [];
    const cashOutflows: any[] = [];

    for (const tx of transactions) {
      const val = Number(tx.total_amount);
      if (
        tx.transaction_type === 'Cash In' ||
        tx.transaction_type === 'Income'
      ) {
        totalInflow += val;
        cashInflows.push({
          date: tx.transaction_date,
          description: tx.description || 'Penerimaan',
          amount: val,
        });
      } else if (
        tx.transaction_type === 'Cash Out' ||
        tx.transaction_type === 'Expense'
      ) {
        totalOutflow += val;
        cashOutflows.push({
          date: tx.transaction_date,
          description: tx.description || 'Pengeluaran',
          amount: val,
        });
      }
    }

    return {
      cashInflows,
      cashOutflows,
      totalInflow,
      totalOutflow,
      netCashFlow: totalInflow - totalOutflow,
    };
  }

  async getBalanceSheetReport(companyId: string, endDate?: Date) {
    const journalWhere: any = {
      company_id: companyId,
      status: { in: ['Posted', 'Reversed'] },
    };
    if (endDate) {
      journalWhere.journal_date = { lte: endDate };
    }

    const items = await this.prisma.journalEntryItem.findMany({
      where: {
        journal_entry: journalWhere,
      },
      include: { account: { include: { account_type: true } } },
    });

    const accountsMap = new Map<
      string,
      { code: string; name: string; debit: number; credit: number; type: string; normal: string }
    >();

    items.forEach((item) => {
      if (!item.account) return;

      const key = item.account.id;
      if (!accountsMap.has(key)) {
        accountsMap.set(key, {
          code: item.account.account_code || '',
          name: item.account.account_name,
          debit: 0,
          credit: 0,
          type: item.account.account_type?.name || 'Other',
          normal: item.account.account_type?.normal_balance || 'Debit',
        });
      }

      const acc = accountsMap.get(key)!;
      acc.debit += Number(item.debit || 0);
      acc.credit += Number(item.credit || 0);
    });

    const report = {
      assets: [] as any[],
      liabilities: [] as any[],
      equity: [] as any[],
      totalAssets: 0,
      totalLiabilities: 0,
      totalEquity: 0,
      currentYearEarnings: 0,
      isBalanced: true,
    };

    const round = (n: number) => Math.round(n * 100) / 100;
    let currentYearEarnings = 0;

    accountsMap.forEach((acc) => {
      const type = acc.type.toUpperCase();
      const code = acc.code;

      const isAsset =
        code.startsWith('1') ||
        type.includes('ASSET') ||
        type.includes('AKTIVA') ||
        type.includes('ASET') ||
        type.includes('KAS') ||
        type.includes('PIUTANG') ||
        type.includes('PERSEDIAAN');
      const isLiability =
        code.startsWith('2') ||
        type.includes('LIABILITY') ||
        type.includes('KEWAJIBAN') ||
        type.includes('HUTANG');
      const isEquity =
        code.startsWith('3') ||
        type.includes('EQUITY') ||
        type.includes('MODAL') ||
        type.includes('EKUITAS');

      if (isAsset) {
        const bal = round(acc.debit - acc.credit);
        if (Math.abs(bal) >= 0.01) {
          report.assets.push({ code: acc.code, name: acc.name, balance: bal, amount: bal, type: acc.type });
        }
        report.totalAssets += bal;
      } else if (isLiability) {
        const bal = round(acc.credit - acc.debit);
        if (Math.abs(bal) >= 0.01) {
          report.liabilities.push({ code: acc.code, name: acc.name, balance: bal, amount: bal, type: acc.type });
        }
        report.totalLiabilities += bal;
      } else if (isEquity) {
        const bal = round(acc.credit - acc.debit);
        if (Math.abs(bal) >= 0.01) {
          report.equity.push({ code: acc.code, name: acc.name, balance: bal, amount: bal, type: acc.type });
        }
        report.totalEquity += bal;
      } else {
        // Income statement accounts (4-* through 9-*) roll into Current Year Earnings
        currentYearEarnings += acc.credit - acc.debit;
      }
    });

    currentYearEarnings = round(currentYearEarnings);
    if (Math.abs(currentYearEarnings) >= 0.01) {
      report.equity.push({
        code: '3-30003',
        name: 'Laba (Rugi) Tahun Berjalan',
        balance: currentYearEarnings,
        amount: currentYearEarnings,
        type: 'Modal',
      });
      report.totalEquity += currentYearEarnings;
    }

    report.totalAssets = round(report.totalAssets);
    report.totalLiabilities = round(report.totalLiabilities);
    report.totalEquity = round(report.totalEquity);
    report.currentYearEarnings = currentYearEarnings;
    report.isBalanced =
      Math.abs(report.totalAssets - (report.totalLiabilities + report.totalEquity)) <= 0.01;

    return report;
  }


  async getCashReconciliation(companyId: string) {
    const cashAccounts = await this.prisma.cashAccount.findMany({
      where: { company_id: companyId },
      include: { chart_of_account: { include: { account_type: true } } },
      orderBy: { created_at: 'asc' },
    });

    const results: any[] = [];
    const claimedCoaIds = new Set<string>();

    for (let idx = 0; idx < cashAccounts.length; idx++) {
      const ca = cashAccounts[idx];
      const operationalBalance = Math.round(Number(ca.current_balance || 0) * 100) / 100;
      let openingBalance = Math.round(Number(ca.opening_balance || 0) * 100) / 100;

      // Aggregate operational FinanceTransactions for this cash account
      const txs = await this.prisma.financeTransaction.findMany({
        where: {
          company_id: companyId,
          cash_account_id: ca.id,
          status: { in: ['COMPLETED', 'Approved'] },
        },
      });

      let cashInflows = 0;
      let cashOutflows = 0;
      let reversalMovements = 0;

      for (const t of txs) {
        const amt = Number(t.total_amount || 0);
        if (t.reference_type === 'PAYMENT_REVERSAL') {
          reversalMovements += amt;
        }
        if (t.transaction_type === 'Cash In' || t.transaction_type === 'Income' || t.transaction_type === 'Transfer In') {
          cashInflows += amt;
        } else if (t.transaction_type === 'Cash Out' || t.transaction_type === 'Expense' || t.transaction_type === 'Transfer Out') {
          cashOutflows += amt;
        }
      }

      cashInflows = Math.round(cashInflows * 100) / 100;
      cashOutflows = Math.round(cashOutflows * 100) / 100;
      reversalMovements = Math.round(reversalMovements * 100) / 100;

      // Self-heal legacy seeded cash accounts where current_balance > 0 but opening_balance was 0 with no transactions
      if (openingBalance === 0 && cashInflows === 0 && cashOutflows === 0 && operationalBalance > 0) {
        openingBalance = operationalBalance;
        await this.prisma.cashAccount.update({
          where: { id: ca.id },
          data: { opening_balance: openingBalance },
        }).catch(() => {});
      }

      const calculatedOperationalClosing = Math.round((openingBalance + cashInflows - cashOutflows) * 100) / 100;

      if (!ca.chart_of_account_id) {
        results.push({
          company_id: companyId,
          cash_account_id: ca.id,
          account_code: ca.code,
          account_name: ca.name,
          currency: ca.currency,
          opening_balance: openingBalance,
          cash_inflows: cashInflows,
          cash_outflows: cashOutflows,
          reversal_movements: reversalMovements,
          calculated_closing_balance: calculatedOperationalClosing,
          operational_balance: operationalBalance,
          mapped_coa: null,
          gl_balance: null,
          difference: null,
          mapping_status: 'UNMAPPED',
          status: 'UNMAPPED',
        });
        continue;
      }

      // If multiple CashAccounts share the exact same COA (e.g. Kas Kecil & Bank BCA both mapped to 1-1001),
      // separate the duplicate onto its own dedicated COA so GL balances do not collide.
      if (claimedCoaIds.has(ca.chart_of_account_id) && ca.chart_of_account) {
        const candidateCode = `1-100${idx + 1}`;
        let dedicatedCoa = await this.prisma.chartOfAccount.findFirst({
          where: {
            company_id: companyId,
            OR: [
              { account_code: candidateCode },
              { account_name: ca.name },
            ],
            id: { notIn: Array.from(claimedCoaIds) },
          },
          include: { account_type: true },
        });

        if (!dedicatedCoa) {
          dedicatedCoa = await this.prisma.chartOfAccount.create({
            data: {
              company_id: companyId,
              account_code: candidateCode,
              account_name: ca.name,
              account_type_id: ca.chart_of_account.account_type_id,
              currency: ca.currency || 'IDR',
              allow_manual_entry: true,
              status: true,
            },
            include: { account_type: true },
          }).catch(() => null as any);
        }

        if (dedicatedCoa) {
          await this.prisma.cashAccount.update({
            where: { id: ca.id },
            data: { chart_of_account_id: dedicatedCoa.id },
          }).catch(() => {});
          ca.chart_of_account_id = dedicatedCoa.id;
          ca.chart_of_account = dedicatedCoa;
        }
      }
      claimedCoaIds.add(ca.chart_of_account_id);

      // Calculate GL Balance: Posted active journals plus original Reversed journals
      const glItems = await this.prisma.journalEntryItem.aggregate({
        where: {
          account_id: ca.chart_of_account_id,
          journal_entry: {
            company_id: companyId,
            status: { in: ['Posted', 'Reversed'] },
          },
        },
        _sum: { debit: true, credit: true },
      });

      let debit = Math.round(Number(glItems._sum.debit || 0) * 100) / 100;
      let credit = Math.round(Number(glItems._sum.credit || 0) * 100) / 100;
      let glNet = debit - credit;
      if (ca.chart_of_account?.account_type?.normal_balance === 'Credit') {
        glNet = credit - debit;
      }

      // Check if an OPENING_BALANCE journal entry exists for this cash account
      let openingJournal = await this.prisma.journalEntry.findFirst({
        where: {
          company_id: companyId,
          reference_type: 'OPENING_BALANCE',
          reference_id: ca.id,
          status: 'Posted',
        },
      });

      // If openingBalance > 0 and no journals exist yet for this cash account's COA, post the Opening Balance Journal Entry
      // so Buku Besar (/finance/gl) and Rekonsiliasi Kas & GL are 100% synchronized (BARU-04)
      if (openingBalance > 0 && !openingJournal && glNet === 0) {
        let equityType = await this.prisma.accountType.findFirst({
          where: {
            company_id: companyId,
            OR: [{ code: 'EQUITY' }, { name: { contains: 'Modal', mode: 'insensitive' } }],
          },
        });
        if (!equityType) {
          equityType = await this.prisma.accountType.create({
            data: {
              company_id: companyId,
              code: 'EQUITY',
              name: 'Modal / Ekuitas',
              normal_balance: 'Credit',
            },
          }).catch(() => null as any);
        }

        if (equityType) {
          let equityCoa = await this.prisma.chartOfAccount.findFirst({
            where: {
              company_id: companyId,
              OR: [
                { account_code: '3-30001' },
                { account_code: '3-1000' },
                { account_type_id: equityType.id },
              ],
            },
          });
          if (!equityCoa) {
            equityCoa = await this.prisma.chartOfAccount.create({
              data: {
                company_id: companyId,
                account_code: '3-30001',
                account_name: 'Modal Disetor / Saldo Awal',
                account_type_id: equityType.id,
                currency: 'IDR',
                allow_manual_entry: true,
                status: true,
              },
            }).catch(() => null as any);
          }

          if (equityCoa) {
            const actorUserId = await this.glService.resolveActorUserId(this.prisma, companyId);
            openingJournal = await this.prisma.journalEntry.create({
              data: {
                company_id: companyId,
                journal_no: `JNL-OB-${ca.code || idx + 1}`,
                journal_date: ca.created_at || new Date(),
                reference_type: 'OPENING_BALANCE',
                reference_id: ca.id,
                idempotency_key: `${companyId}-OPENING_BALANCE-${ca.id}`,
                description: `Saldo Awal Kas & Bank - ${ca.name} (${ca.code})`,
                status: 'Posted',
                created_by: actorUserId,
                items: {
                  create: [
                    {
                      account_id: ca.chart_of_account_id,
                      debit: openingBalance,
                      credit: 0,
                      description: `Saldo Awal ${ca.name}`,
                    },
                    {
                      account_id: equityCoa.id,
                      debit: 0,
                      credit: openingBalance,
                      description: `Penyeimbang Saldo Awal ${ca.name}`,
                    },
                  ],
                },
              },
            }).catch(() => null as any);

            if (openingJournal) {
              debit += openingBalance;
              glNet = debit - credit;
              if (ca.chart_of_account?.account_type?.normal_balance === 'Credit') {
                glNet = credit - debit;
              }
            }
          }
        }
      }

      const glBalance = openingJournal
        ? Math.round(glNet * 100) / 100
        : Math.round((openingBalance + glNet) * 100) / 100;
      const difference = Math.round(Math.abs(operationalBalance - glBalance) * 100) / 100;
      const isMatched = difference <= 0.01;

      results.push({
        company_id: companyId,
        cash_account_id: ca.id,
        account_code: ca.code,
        account_name: ca.name,
        currency: ca.currency,
        opening_balance: openingBalance,
        cash_inflows: cashInflows,
        cash_outflows: cashOutflows,
        reversal_movements: reversalMovements,
        calculated_closing_balance: calculatedOperationalClosing,
        operational_balance: operationalBalance,
        mapped_coa: ca.chart_of_account
          ? {
              id: ca.chart_of_account.id,
              code: ca.chart_of_account.account_code,
              name: ca.chart_of_account.account_name,
            }
          : null,
        gl_balance: glBalance,
        difference: difference,
        mapping_status: 'MAPPED',
        status: isMatched ? 'MATCHED' : 'MISMATCH',
      });
    }

    return results;
  }

  async transferCash(companyId: string, userId: string, data: {
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    transactionDate?: Date;
    description?: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const { fromAccountId, toAccountId, amount, description } = data;
      const transactionDate = data.transactionDate ? new Date(data.transactionDate) : new Date();

      if (fromAccountId === toAccountId) {
        throw new BadRequestException('Rekening asal dan tujuan tidak boleh sama');
      }

      if (amount <= 0) {
        throw new BadRequestException('Nominal transfer harus lebih besar dari 0');
      }

      const fromAccount = await tx.cashAccount.findFirst({
        where: { id: fromAccountId, company_id: companyId },
      });
      if (!fromAccount) {
        throw new BadRequestException('Rekening asal tidak ditemukan');
      }

      const toAccount = await tx.cashAccount.findFirst({
        where: { id: toAccountId, company_id: companyId },
      });
      if (!toAccount) {
        throw new BadRequestException('Rekening tujuan tidak ditemukan');
      }

      // 1. Update balances manually only if GL journal won't auto-update them
      const willAutoUpdateViaGl =
        fromAccount.chart_of_account_id &&
        toAccount.chart_of_account_id &&
        fromAccount.chart_of_account_id !== toAccount.chart_of_account_id;

      if (!willAutoUpdateViaGl) {
        await tx.cashAccount.update({
          where: { id: fromAccountId },
          data: { current_balance: { decrement: amount } },
        });

        await tx.cashAccount.update({
          where: { id: toAccountId },
          data: { current_balance: { increment: amount } },
        });
      }

      // 2. Create outgoing & incoming FinanceTransaction
      const transferOutNo = `TRF-OUT-${Date.now()}`;
      const transferInNo = `TRF-IN-${Date.now()}`;

      const outTx = await tx.financeTransaction.create({
        data: {
          company_id: companyId,
          cash_account_id: fromAccountId,
          transaction_no: transferOutNo,
          transaction_date: transactionDate,
          transaction_type: 'Transfer Out',
          total_amount: amount,
          description: description || `Transfer dana ke ${toAccount.name}`,
          status: 'COMPLETED',
          created_by: userId,
        },
      });

      const inTx = await tx.financeTransaction.create({
        data: {
          company_id: companyId,
          cash_account_id: toAccountId,
          transaction_no: transferInNo,
          transaction_date: transactionDate,
          transaction_type: 'Transfer In',
          total_amount: amount,
          description: description || `Terima transfer dari ${fromAccount.name}`,
          status: 'COMPLETED',
          created_by: userId,
        },
      });

      // 3. GL Double Entry if Chart of Accounts are mapped
      if (fromAccount.chart_of_account_id && toAccount.chart_of_account_id) {
        await this.glService.createJournalEntryWithinTx(tx as any, {
          companyId,
          entryDate: transactionDate,
          referenceType: 'FINANCE',
          referenceId: outTx.id,
          description: `Transfer Dana: ${fromAccount.name} -> ${toAccount.name}`,
          items: [
            { accountId: toAccount.chart_of_account_id, debit: amount, credit: 0 },
            { accountId: fromAccount.chart_of_account_id, debit: 0, credit: amount },
          ],
        });
      }

      return {
        success: true,
        transferOut: outTx,
        transferIn: inTx,
      };
    });
  }
}
