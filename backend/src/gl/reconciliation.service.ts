import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GlService } from './gl.service';

@Injectable()
export class ReconciliationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly glService: GlService,
  ) {}

  private roundMoney(val: number): number {
    return Math.round(Number(val || 0) * 100) / 100;
  }

  private roundQty(val: number): number {
    return Math.round(Number(val || 0) * 10000) / 10000;
  }

  async runFullReconciliation(companyId: string) {
    // 1. Trial Balance & Journal Balance Integrity
    const trialBalance = await this.glService.getTrialBalance(companyId);
    const postedJournals = await this.prisma.journalEntry.findMany({
      where: {
        company_id: companyId,
        status: { in: ['Posted', 'Reversed'] },
      },
      include: { items: true },
    });

    const unbalancedJournalIds: string[] = [];
    for (const j of postedJournals) {
      const jd = (j.items || []).reduce((s, it) => s + Number(it.debit || 0), 0);
      const jc = (j.items || []).reduce((s, it) => s + Number(it.credit || 0), 0);
      if (Math.abs(jd - jc) > 0.01) {
        unbalancedJournalIds.push(j.id);
      }
    }

    // 2. Load all posted JournalEntryItems with COA for Equation, Subledger & P&L checks
    const glItems = await this.prisma.journalEntryItem.findMany({
      where: {
        journal_entry: {
          company_id: companyId,
          status: { in: ['Posted', 'Reversed'] },
        },
      },
      include: { account: { include: { account_type: true } } },
    });

    let totalAssets = 0;
    let totalLiabilities = 0;
    let totalBaseEquity = 0;
    let totalRevenue = 0;
    let totalContraRevenue = 0;
    let totalCogs = 0;
    let totalExpenses = 0;
    let totalOtherIncome = 0;
    let totalOtherExpenses = 0;

    let arGlBalance = 0;
    let apGlBalance = 0;
    let inventoryGlBalance = 0;
    const glByCoaId = new Map<string, { debit: number; credit: number }>();

    for (const item of glItems) {
      const acc = item.account;
      if (!acc) continue;
      const d = Number(item.debit || 0);
      const c = Number(item.credit || 0);

      const prevCoa = glByCoaId.get(acc.id) || { debit: 0, credit: 0 };
      prevCoa.debit += d;
      prevCoa.credit += c;
      glByCoaId.set(acc.id, prevCoa);

      const code = acc.account_code || '';
      const name = (acc.account_name || '').toUpperCase();
      const typeName = (acc.account_type?.name || '').toUpperCase();

      // Specific control accounts
      if (['1-10100', '1-1200', '1200', '1-1004', '1102'].includes(code) || name.includes('PIUTANG USAHA')) {
        arGlBalance += d - c;
      }
      if (['2-20100', '2-1100', '2100'].includes(code) || name.includes('HUTANG USAHA')) {
        apGlBalance += c - d;
      }
      if (['1-10200', '1-1300', '1300'].includes(code) || name === 'PERSEDIAAN BARANG' || name === 'INVENTORY ASSET') {
        inventoryGlBalance += d - c;
      }

      // Balance Sheet vs P&L classification
      if (
        code.startsWith('1') ||
        typeName.includes('ASSET') ||
        typeName.includes('AKTIVA') ||
        typeName.includes('ASET') ||
        typeName.includes('KAS') ||
        typeName.includes('PIUTANG') ||
        typeName.includes('PERSEDIAAN')
      ) {
        totalAssets += d - c;
      } else if (
        code.startsWith('2') ||
        typeName.includes('LIABILITY') ||
        typeName.includes('KEWAJIBAN') ||
        typeName.includes('HUTANG')
      ) {
        totalLiabilities += c - d;
      } else if (
        code.startsWith('3') ||
        typeName.includes('EQUITY') ||
        typeName.includes('MODAL') ||
        typeName.includes('EKUITAS')
      ) {
        totalBaseEquity += c - d;
      } else if (
        code.startsWith('5') ||
        typeName.includes('HPP') ||
        typeName.includes('BEBAN POKOK') ||
        typeName.includes('COGS')
      ) {
        totalCogs += d - c;
      } else if (code.startsWith('7') || typeName.includes('PENDAPATAN LAIN')) {
        totalOtherIncome += c - d;
      } else if (
        code.startsWith('4') ||
        (!typeName.includes('BEBAN') && typeName.includes('PENDAPATAN')) ||
        typeName.includes('REVENUE')
      ) {
        if (
          name.includes('RETUR') ||
          name.includes('DISKON') ||
          typeName.includes('CONTRA')
        ) {
          totalContraRevenue += d - c;
        } else {
          totalRevenue += c - d;
        }
      } else if (code.startsWith('8') || code.startsWith('9') || typeName.includes('LAINNYA')) {
        if (acc.account_type?.normal_balance?.toUpperCase() === 'CREDIT') {
          totalOtherIncome += c - d;
        } else {
          totalOtherExpenses += d - c;
        }
      } else {
        totalExpenses += d - c;
      }
    }

    const netRevenue = this.roundMoney(totalRevenue - totalContraRevenue);
    const grossProfit = this.roundMoney(netRevenue - totalCogs);
    const netProfit = this.roundMoney(
      grossProfit - totalExpenses + totalOtherIncome - totalOtherExpenses,
    );

    totalAssets = this.roundMoney(totalAssets);
    totalLiabilities = this.roundMoney(totalLiabilities);
    totalBaseEquity = this.roundMoney(totalBaseEquity);
    const totalEquityWithEarnings = this.roundMoney(totalBaseEquity + netProfit);
    const equationDiff = this.roundMoney(
      Math.abs(totalAssets - (totalLiabilities + totalEquityWithEarnings)),
    );

    // 3. Cash Subledger vs GL
    const cashAccounts = await this.prisma.cashAccount.findMany({
      where: { company_id: companyId, status: true, deleted_at: null },
      include: { chart_of_account: { include: { account_type: true } } },
    });

    const cashChecks: Array<{
      cashAccountId: string;
      code: string;
      name: string;
      operationalBalance: number;
      glBalance: number;
      difference: number;
      mapped: boolean;
      passed: boolean;
    }> = [];
    let totalCashOperational = 0;
    let totalCashGl = 0;

    for (const ca of cashAccounts) {
      const operational = this.roundMoney(Number(ca.current_balance || 0));
      totalCashOperational += operational;

      let glBal = operational;
      if (ca.chart_of_account_id) {
        const sums = glByCoaId.get(ca.chart_of_account_id) || { debit: 0, credit: 0 };
        const isCredit =
          ca.chart_of_account?.account_type?.normal_balance?.toUpperCase() === 'CREDIT';
        glBal = this.roundMoney(isCredit ? sums.credit - sums.debit : sums.debit - sums.credit);
        totalCashGl += glBal;
      }

      const diff = this.roundMoney(Math.abs(operational - glBal));
      cashChecks.push({
        cashAccountId: ca.id,
        code: ca.code,
        name: ca.name,
        operationalBalance: operational,
        glBalance: glBal,
        difference: diff,
        mapped: Boolean(ca.chart_of_account_id),
        passed: !ca.chart_of_account_id || diff <= 0.01,
      });
    }

    // 4. AR Subledger vs GL
    const openArInvoices = await this.prisma.invoice.findMany({
      where: {
        company_id: companyId,
        type: { in: ['AR', 'SALES_INVOICE'] },
        status: { in: ['POSTED', 'PARTIALLY PAID'] },
        deleted_at: null,
      },
      select: { remaining_amount: true },
    });
    const arSubledgerTotal = this.roundMoney(
      openArInvoices.reduce((s, inv) => s + Number(inv.remaining_amount || 0), 0),
    );
    arGlBalance = this.roundMoney(arGlBalance);
    const arDiff = this.roundMoney(Math.abs(arSubledgerTotal - arGlBalance));

    // 5. AP Subledger vs GL
    const openApBills = await this.prisma.invoice.findMany({
      where: {
        company_id: companyId,
        type: { in: ['AP', 'VENDOR_BILL'] },
        status: { in: ['POSTED', 'PARTIALLY PAID'] },
        deleted_at: null,
      },
      select: { remaining_amount: true },
    });
    const apSubledgerTotal = this.roundMoney(
      openApBills.reduce((s, inv) => s + Number(inv.remaining_amount || 0), 0),
    );
    apGlBalance = this.roundMoney(apGlBalance);
    const apDiff = this.roundMoney(Math.abs(apSubledgerTotal - apGlBalance));

    // 6. Inventory Subledger vs FIFO vs GL
    const [stocks, movements, fifoLayers] = await Promise.all([
      this.prisma.warehouseStock.findMany({ where: { company_id: companyId } }),
      this.prisma.stockMovement.findMany({ where: { company_id: companyId } }),
      this.prisma.inventoryCostLayer.findMany({
        where: { company_id: companyId, remaining_quantity: { gt: 0 } },
      }),
    ]);

    const warehouseStockQty = this.roundQty(
      stocks.reduce((s, st) => s + Number(st.current_stock || 0), 0),
    );
    const stockMovementNetQty = this.roundQty(
      movements.reduce((s, mv) => s + Number(mv.qty_in || 0) - Number(mv.qty_out || 0), 0),
    );
    const fifoRemainingQty = this.roundQty(
      fifoLayers.reduce((s, fl) => s + Number(fl.remaining_quantity || 0), 0),
    );
    const fifoValuationTotal = this.roundMoney(
      fifoLayers.reduce(
        (s, fl) => s + Number(fl.remaining_quantity || 0) * Number(fl.unit_cost || 0),
        0,
      ),
    );
    inventoryGlBalance = this.roundMoney(inventoryGlBalance);
    const invValDiff = this.roundMoney(Math.abs(fifoValuationTotal - inventoryGlBalance));

    const trialPassed =
      trialBalance.isBalanced && unbalancedJournalIds.length === 0;
    const equationPassed = equationDiff <= 0.01;
    const cashPassed = cashChecks.every((c) => c.passed);
    const arPassed = arDiff <= 0.01;
    const apPassed = apDiff <= 0.01;
    const inventoryPassed =
      Math.abs(warehouseStockQty - fifoRemainingQty) <= 0.001 &&
      (movements.length === 0 || Math.abs(warehouseStockQty - stockMovementNetQty) <= 0.001) &&
      invValDiff <= 0.01;

    return {
      companyId,
      allPassed:
        trialPassed &&
        equationPassed &&
        cashPassed &&
        arPassed &&
        apPassed &&
        inventoryPassed,
      trialBalance: {
        totalDebit: trialBalance.totalDebit,
        totalCredit: trialBalance.totalCredit,
        difference: trialBalance.difference,
        unbalancedJournalIds,
        passed: trialPassed,
      },
      accountingEquation: {
        totalAssets,
        totalLiabilities,
        totalBaseEquity,
        currentYearEarnings: netProfit,
        totalEquityWithEarnings,
        difference: equationDiff,
        passed: equationPassed,
      },
      cashSubledgerVsGl: {
        totalOperationalBalance: this.roundMoney(totalCashOperational),
        totalGlBalance: this.roundMoney(totalCashGl),
        accounts: cashChecks,
        passed: cashPassed,
      },
      arSubledgerVsGl: {
        openInvoicesTotal: arSubledgerTotal,
        glBalance: arGlBalance,
        difference: arDiff,
        passed: arPassed,
      },
      apSubledgerVsGl: {
        openBillsTotal: apSubledgerTotal,
        glBalance: apGlBalance,
        difference: apDiff,
        passed: apPassed,
      },
      inventorySubledgerVsGl: {
        warehouseStockQty,
        stockMovementNetQty,
        fifoRemainingQty,
        fifoValuationTotal,
        glBalance: inventoryGlBalance,
        valuationDifference: invValDiff,
        passed: inventoryPassed,
      },
      pnlSummary: {
        totalRevenue: this.roundMoney(totalRevenue),
        totalContraRevenue: this.roundMoney(totalContraRevenue),
        netRevenue,
        totalCogs: this.roundMoney(totalCogs),
        grossProfit,
        totalExpenses: this.roundMoney(totalExpenses),
        totalOtherIncome: this.roundMoney(totalOtherIncome),
        totalOtherExpenses: this.roundMoney(totalOtherExpenses),
        netProfit,
      },
    };
  }
}
