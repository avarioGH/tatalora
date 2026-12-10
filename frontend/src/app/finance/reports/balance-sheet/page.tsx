"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FinanceAPI } from "@/lib/api"
import { ArrowLeft, Loader2, Download, Scale, Calendar, Filter } from "lucide-react"
import { Input } from "@/components/ui/input"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export default function BalanceSheetPage() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [asOfDate, setAsOfDate] = useState(
    new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }),
  )

  useEffect(() => {
    fetchData(asOfDate)
  }, [])

  const fetchData = async (targetDate: string = asOfDate) => {
    try {
      setLoading(true)
      const res = await FinanceAPI.getBalanceSheetReport({
        end_date: targetDate,
      })
      setData(res)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const getLineAmount = (item: any): number => {
    const raw = item?.amount ?? item?.balance ?? 0
    const parsed = Number(raw)
    return Number.isFinite(parsed) ? parsed : 0
  }

  const formatIDR = (val: unknown) => {
    const num = Number(val ?? 0)
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
    }).format(Number.isFinite(num) ? num : 0)
  }

  const handleExportCSV = () => {
    if (!data) return
    const rows: string[][] = [
      ["Kategori", "Kode", "Nama Akun", "Saldo (IDR)"],
      ...(data.assets || []).map((it: any) => [
        "Aktiva",
        it.code || "-",
        it.name || "-",
        String(getLineAmount(it)),
      ]),
      ["Aktiva", "", "Total Aktiva", String(Number(data.totalAssets || 0))],
      ...(data.liabilities || []).map((it: any) => [
        "Kewajiban",
        it.code || "-",
        it.name || "-",
        String(getLineAmount(it)),
      ]),
      [
        "Kewajiban",
        "",
        "Total Kewajiban",
        String(Number(data.totalLiabilities || 0)),
      ],
      ...(data.equity || []).map((it: any) => [
        "Ekuitas",
        it.code || "-",
        it.name || "-",
        String(getLineAmount(it)),
      ]),
      ["Ekuitas", "", "Total Ekuitas", String(Number(data.totalEquity || 0))],
      [
        "Ringkasan",
        "",
        "Total Pasiva (Kewajiban + Ekuitas)",
        String(Number(data.totalLiabilities || 0) + Number(data.totalEquity || 0)),
      ],
    ]
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `neraca-keuangan-${asOfDate}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const totalAssets = Number(data?.totalAssets || 0)
  const totalLiabilities = Number(data?.totalLiabilities || 0)
  const totalEquity = Number(data?.totalEquity || 0)
  const totalPasiva = totalLiabilities + totalEquity

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      <div className="flex items-center gap-4">
        <Link href="/finance/reports">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground dark:text-white">
            Neraca Keuangan
          </h1>
          <p className="text-muted-foreground text-sm">
            Balance Sheet - Posisi Keuangan Perusahaan
          </p>
        </div>
        <div className="ml-auto">
          <Button
            variant="outline"
            className="gap-2"
            onClick={handleExportCSV}
            disabled={!data}
          >
            <Download className="w-4 h-4" /> Export
          </Button>
        </div>
      </div>

      {/* As-of Date Control */}
      <Card className="border shadow-xs bg-card">
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">
              Posisi Keuangan Per Tanggal (As of):
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value)}
              className="w-40 h-9 text-xs"
            />
            <Button
              size="sm"
              onClick={() => fetchData(asOfDate)}
              className="h-9 px-3 text-xs bg-primary text-primary-foreground"
            >
              <Filter className="w-3.5 h-3.5 mr-1" /> Terapkan
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* ASSETS */}
        <Card className="border-t-4 border-t-blue-500 shadow-md">
          <CardHeader className="bg-muted/30/50 pb-4">
            <CardTitle className="text-blue-700 dark:text-blue-400 flex items-center gap-2">
              <Scale className="w-5 h-5" /> Aktiva (Assets)
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="space-y-4">
              {(!data?.assets || data.assets.length === 0) ? (
                <p className="text-sm text-muted-foreground italic">
                  Belum ada saldo aktiva pada tanggal ini.
                </p>
              ) : (
                data.assets.map((item: any, idx: number) => (
                  <div
                    key={item.code || idx}
                    className="flex justify-between text-sm items-center border-b border-dashed border-border pb-2"
                  >
                    <span className="text-foreground font-medium">
                      {item.name}
                    </span>
                    <span className="font-semibold">
                      {formatIDR(getLineAmount(item))}
                    </span>
                  </div>
                ))
              )}

              <div className="flex justify-between items-center pt-4 text-lg font-bold text-blue-700 dark:text-blue-400">
                <span>Total Aktiva</span>
                <span>{formatIDR(totalAssets)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* LIABILITIES & EQUITY */}
        <div className="space-y-6">
          <Card className="border-t-4 border-t-orange-500 shadow-md">
            <CardHeader className="bg-muted/30/50 pb-4">
              <CardTitle className="text-orange-700 dark:text-orange-400">
                Kewajiban (Liabilities)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="space-y-4">
                {(!data?.liabilities || data.liabilities.length === 0) ? (
                  <p className="text-sm text-muted-foreground italic">
                    Belum ada saldo kewajiban pada tanggal ini.
                  </p>
                ) : (
                  data.liabilities.map((item: any, idx: number) => (
                    <div
                      key={item.code || idx}
                      className="flex justify-between text-sm items-center border-b border-dashed border-border pb-2"
                    >
                      <span className="text-foreground font-medium">
                        {item.name}
                      </span>
                      <span className="font-semibold">
                        {formatIDR(getLineAmount(item))}
                      </span>
                    </div>
                  ))
                )}

                <div className="flex justify-between items-center pt-2 text-md font-bold text-orange-700 dark:text-orange-500">
                  <span>Total Kewajiban</span>
                  <span>{formatIDR(totalLiabilities)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-t-4 border-t-purple-500 shadow-md">
            <CardHeader className="bg-muted/30/50 pb-4">
              <CardTitle className="text-purple-700 dark:text-purple-400">
                Ekuitas (Equity)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="space-y-4">
                {(!data?.equity || data.equity.length === 0) ? (
                  <p className="text-sm text-muted-foreground italic">
                    Belum ada saldo ekuitas pada tanggal ini.
                  </p>
                ) : (
                  data.equity.map((item: any, idx: number) => (
                    <div
                      key={item.code || idx}
                      className="flex justify-between text-sm items-center border-b border-dashed border-border pb-2"
                    >
                      <span className="text-foreground font-medium">
                        {item.name}
                      </span>
                      <span className="font-semibold">
                        {formatIDR(getLineAmount(item))}
                      </span>
                    </div>
                  ))
                )}

                <div className="flex justify-between items-center pt-2 text-md font-bold text-purple-700 dark:text-purple-500">
                  <span>Total Ekuitas</span>
                  <span>{formatIDR(totalEquity)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="bg-slate-900 text-white p-4 rounded-xl shadow-lg flex justify-between items-center text-lg font-bold">
            <span>Total Pasiva (Kewajiban + Ekuitas)</span>
            <span>{formatIDR(totalPasiva)}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
