"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, Plus, Trash2, Save, Loader2, CheckCircle2, AlertTriangle } from "lucide-react"
import { api } from "@/lib/api"

export default function CreateJournalEntryPage() {
  const router = useRouter()
  const [accounts, setAccounts] = useState<any[]>([])
  const [saving, setSaving] = useState(false)

  const [entryDate, setEntryDate] = useState(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }))
  const [referenceNo, setReferenceNo] = useState(`JNL-${Date.now().toString().slice(-6)}`)
  const [description, setDescription] = useState("")

  const [lines, setLines] = useState([
    { id: 1, accountId: "", desc: "", debit: 0, credit: 0 },
    { id: 2, accountId: "", desc: "", debit: 0, credit: 0 },
  ])

  useEffect(() => {
    api.get("/gl/accounts").then((res) => {
      const list = Array.isArray(res.data) ? res.data : res.data?.data || []
      setAccounts(list)
    }).catch(() => {})
  }, [])

  const addLine = () => {
    setLines([...lines, { id: Date.now(), accountId: "", desc: "", debit: 0, credit: 0 }])
  }

  const removeLine = (id: number) => {
    if (lines.length > 2) {
      setLines(lines.filter((l) => l.id !== id))
    }
  }

  const updateLine = (idx: number, field: string, val: any) => {
    const updated = [...lines]
    updated[idx] = { ...updated[idx], [field]: val }
    setLines(updated)
  }

  const totalDebit = lines.reduce((sum, l) => sum + (Number(l.debit) || 0), 0)
  const totalCredit = lines.reduce((sum, l) => sum + (Number(l.credit) || 0), 0)
  const isBalanced = totalDebit > 0 && Math.abs(totalDebit - totalCredit) < 0.01

  const formatIDR = (val: number) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(val || 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isBalanced) {
      alert("Total Debit dan Kredit harus seimbang dan lebih dari 0!")
      return
    }
    const validLines = lines.filter((l) => l.accountId && (Number(l.debit) > 0 || Number(l.credit) > 0))
    if (validLines.length < 2) {
      alert("Minimal 2 baris akun yang valid harus diisi!")
      return
    }

    setSaving(true)
    try {
      await api.post("/gl/journals", {
        entryDate: new Date(entryDate),
        referenceType: "MANUAL",
        referenceId: referenceNo,
        description: description || `Jurnal Umum ${referenceNo}`,
        items: validLines.map((l) => ({
          accountId: l.accountId,
          debit: Number(l.debit) || 0,
          credit: Number(l.credit) || 0,
        })),
      })
      alert("Jurnal Umum berhasil disimpan dan diposting!")
      router.push("/finance/gl")
    } catch (err: any) {
      alert("Gagal menyimpan jurnal: " + (err.response?.data?.message || err.message))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 pb-16 max-w-5xl mx-auto">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Buat Jurnal Umum</h1>
          <p className="text-sm text-muted-foreground">Catat penyesuaian akuntansi manual (Debit & Kredit harus seimbang).</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-base">Informasi Jurnal</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Tanggal Transaksi</Label>
              <Input type="date" required value={entryDate} onChange={(e) => setEntryDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>No. Referensi</Label>
              <Input required value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} />
            </div>
            <div className="space-y-1.5 md:col-span-3">
              <Label>Memo / Keterangan</Label>
              <Textarea
                rows={2}
                placeholder="Catatan atau alasan pembuatan jurnal umum..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Rincian Akun (Debit / Kredit)</CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={addLine} className="gap-1.5">
              <Plus className="h-4 w-4" /> Tambah Baris
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[38%]">Akun</TableHead>
                  <TableHead className="w-[24%]">Deskripsi</TableHead>
                  <TableHead className="w-[16%] text-right">Debit (Rp)</TableHead>
                  <TableHead className="w-[16%] text-right">Kredit (Rp)</TableHead>
                  <TableHead className="w-[6%]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.map((line, idx) => (
                  <TableRow key={line.id}>
                    <TableCell>
                      <select
                        value={line.accountId}
                        onChange={(e) => updateLine(idx, "accountId", e.target.value)}
                        className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
                      >
                        <option value="">-- Pilih Akun --</option>
                        {accounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            ({acc.account_code}) {acc.account_name}
                          </option>
                        ))}
                      </select>
                    </TableCell>
                    <TableCell>
                      <Input
                        placeholder="Keterangan baris..."
                        value={line.desc}
                        onChange={(e) => updateLine(idx, "desc", e.target.value)}
                        className="text-xs"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        value={line.debit || ""}
                        onChange={(e) => updateLine(idx, "debit", Number(e.target.value))}
                        className="text-right text-xs font-mono"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        value={line.credit || ""}
                        onChange={(e) => updateLine(idx, "credit", Number(e.target.value))}
                        className="text-right text-xs font-mono"
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={lines.length <= 2}
                        onClick={() => removeLine(line.id)}
                        className="h-8 w-8 text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="p-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-muted/20">
              <div className="flex items-center gap-2 text-sm">
                {isBalanced ? (
                  <span className="flex items-center gap-1.5 text-emerald-600 font-medium">
                    <CheckCircle2 className="h-4 w-4" /> Jurnal Seimbang
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-amber-600 font-medium">
                    <AlertTriangle className="h-4 w-4" /> Selisih: {formatIDR(Math.abs(totalDebit - totalCredit))}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-6 text-sm font-semibold">
                <div>Total Debit: <span className="font-mono text-primary">{formatIDR(totalDebit)}</span></div>
                <div>Total Kredit: <span className="font-mono text-primary">{formatIDR(totalCredit)}</span></div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Batal
          </Button>
          <Button type="submit" disabled={saving || !isBalanced} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Posting Jurnal Umum
          </Button>
        </div>
      </form>
    </div>
  )
}
