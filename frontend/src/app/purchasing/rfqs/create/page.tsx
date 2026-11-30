"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { 
  Card, CardContent, CardHeader, CardTitle 
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { 
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue 
} from "@/components/ui/select"
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import { 
  Plus, Trash2, ArrowLeft, Save, Paperclip, FileText, HelpCircle, FileCheck, Loader2
} from "lucide-react"
import { api, B2BApi, InventoryAPI } from "@/lib/api"
import { QuickAddCustomerModal, QuickAddProductModal, QuickAddTaxModal } from "@/components/sales/quick-modals"

interface AvailableTax {
  id: string
  name: string
  rate: number
}

const DEFAULT_TAXES: AvailableTax[] = [
  { id: "tax-0", name: "Bebas Pajak (0%)", rate: 0 },
  { id: "tax-11", name: "PPN 11%", rate: 11 },
  { id: "tax-12", name: "PPN 12%", rate: 12 }
]

export default function CreateRFQPage() {
  const router = useRouter()
  const todayStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })
  const expDateStr = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })

  const [suppliers, setSuppliers] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [availableTaxes, setAvailableTaxes] = useState<AvailableTax[]>(DEFAULT_TAXES)
  const [submitting, setSubmitting] = useState(false)

  // Modals
  const [supplierModalOpen, setSupplierModalOpen] = useState(false)
  const [productModalOpen, setProductModalOpen] = useState(false)
  const [taxModalOpen, setTaxModalOpen] = useState(false)
  const [activeItemTaxIndex, setActiveItemTaxIndex] = useState<number | null>(null)

  // Form Header State
  const [supplierId, setSupplierId] = useState("")
  const [email, setEmail] = useState("")
  const [billingAddress, setBillingAddress] = useState("")
  const [transactionDate, setTransactionDate] = useState(todayStr)
  const [expirationDate, setExpirationDate] = useState(expDateStr)
  const [paymentTerms, setPaymentTerms] = useState("net30")
  const [transactionNo, setTransactionNo] = useState(`RFQ-${Date.now().toString().slice(-6)}`)
  const [vendorRef, setVendorRef] = useState("")
  const [tag, setTag] = useState("")
  const [currency, setCurrency] = useState("IDR")
  const [taxInclusive, setTaxInclusive] = useState(false)

  // Line items
  const [items, setItems] = useState<any[]>([
    { id: 1, product_id: "", description: "", qty: 1, unit: "Pcs", price: 0, discount_percent: 0, tax_percent: 0, total: 0 }
  ])

  // Bottom Form Inputs
  const [message, setMessage] = useState("")
  const [memo, setMemo] = useState("")
  const [discountType, setDiscountType] = useState<"percent" | "amount">("percent")
  const [globalDiscountVal, setGlobalDiscountVal] = useState<number | string>(0)

  useEffect(() => {
    async function loadMaster() {
      try {
        const [supRes, prodRes] = await Promise.all([
          api.get("/customers?limit=100").catch(() => ({ data: [] })),
          InventoryAPI.getProducts().catch(() => [])
        ])
        const list = supRes?.data?.data || supRes?.data || (Array.isArray(supRes) ? supRes : [])
        const rawSuppliers = list.filter((s: any) => {
          const roles = Array.isArray(s.roles) ? s.roles.map((r: string) => String(r).toUpperCase()) : []
          return roles.some((r: string) => r === 'VENDOR' || r === 'SUPPLIER')
        })
        const rawProducts = prodRes?.data || (Array.isArray(prodRes) ? prodRes : [])
        setSuppliers(rawSuppliers)
        setProducts(rawProducts)
      } catch (err) {
        console.error("Failed to load RFQ master data:", err)
      }
    }
    loadMaster()
  }, [])

  const handleSupplierChange = (val: string) => {
    setSupplierId(val)
    const sup = suppliers.find(s => s.id === val)
    if (sup) {
      if (sup.email) setEmail(sup.email)
      if (sup.address) setBillingAddress(sup.address)
    }
  }

  const handleItemChange = (index: number, field: string, value: any) => {
    const updated = [...items]
    const item = { ...updated[index], [field]: value }

    if (field === "product_id") {
      const prod = products.find(p => p.id === value)
      if (prod) {
        item.description = prod.name || ""
        item.price = Number(prod.purchase_price || prod.cost_price || 0)
        item.unit = typeof prod.unit === 'object' && prod.unit !== null ? (prod.unit.name || "Pcs") : (prod.unit || "Pcs")
      }
    }

    const qty = Number(item.qty || 0)
    const price = Number(item.price || 0)
    const discPct = Math.min(100, Math.max(0, Number(item.discount_percent || 0)))
    const taxPct = Number(item.tax_percent || 0)

    const gross = qty * price
    const lineDiscount = (gross * discPct) / 100
    const taxableBase = Math.max(0, gross - lineDiscount)
    const lineTax = (taxableBase * taxPct) / 100
    item.total = taxableBase + lineTax

    updated[index] = item
    setItems(updated)
  }

  const addRow = () => {
    setItems([
      ...items,
      { id: Date.now(), product_id: "", description: "", qty: 1, unit: "Pcs", price: 0, discount_percent: 0, tax_percent: 0, total: 0 }
    ])
  }

  const removeRow = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index))
    }
  }

  // Calculations
  const grossSubtotal = items.reduce((sum, it) => {
    return sum + ((Number(it.qty) || 0) * (Number(it.price) || 0))
  }, 0)

  const lineDiscountTotal = items.reduce((sum, it) => {
    const gross = (Number(it.qty) || 0) * (Number(it.price) || 0)
    return sum + ((gross * (Number(it.discount_percent) || 0)) / 100)
  }, 0)

  const subtotalAfterLineDisc = Math.max(0, grossSubtotal - lineDiscountTotal)

  const globalDiscount = discountType === "percent"
    ? (subtotalAfterLineDisc * Math.min(100, Number(globalDiscountVal) || 0)) / 100
    : Math.min(subtotalAfterLineDisc, Number(globalDiscountVal) || 0)

  const taxableBaseTotal = Math.max(0, subtotalAfterLineDisc - globalDiscount)

  const lineTaxTotal = items.reduce((sum, it) => {
    const itemGross = (Number(it.qty) || 0) * (Number(it.price) || 0)
    const itemDisc = (itemGross * (Number(it.discount_percent) || 0)) / 100
    const itemBase = Math.max(0, itemGross - itemDisc)
    // proportional global discount allocation if needed
    const ratio = grossSubtotal > 0 ? (itemGross / grossSubtotal) : 0
    const allocatedGlobalDisc = globalDiscount * ratio
    const netBase = Math.max(0, itemBase - allocatedGlobalDisc)
    return sum + ((netBase * (Number(it.tax_percent) || 0)) / 100)
  }, 0)

  const total = taxableBaseTotal + lineTaxTotal

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(val || 0)
  }

  const handleSave = async (status: "DRAFT" | "SENT" = "DRAFT") => {
    if (!supplierId) {
      alert("Pilih supplier / vendor terlebih dahulu!")
      return
    }
    const validItems = items.filter(it => it.product_id || it.description)
    if (validItems.length === 0) {
      alert("Tambahkan minimal 1 item produk!")
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        partner_id: supplierId,
        supplier_id: supplierId,
        rfq_number: transactionNo,
        date: transactionDate,
        due_date: expirationDate,
        payment_terms: paymentTerms,
        notes: message || memo,
        message,
        memo,
        reference: vendorRef,
        subtotal: taxableBaseTotal,
        tax: lineTaxTotal,
        total_amount: total,
        status,
        items: validItems.map(it => ({
          product_id: it.product_id || undefined,
          description: it.description,
          quantity: Number(it.qty),
          unit: it.unit,
          unit_price: Number(it.price),
          discount: (Number(it.qty) * Number(it.price) * Number(it.discount_percent || 0)) / 100,
          total: it.total
        }))
      }

      await api.post("/purchasing/rfqs", payload).catch(async () => {
        // Fallback endpoint
        await api.post("/purchasing/requests", payload)
      })

      alert(status === "DRAFT" ? "Draf Penawaran Pembelian (RFQ) berhasil disimpan!" : "Penawaran Pembelian (RFQ) berhasil dibuat & dikirim!")
      router.push("/purchasing")
    } catch (err: any) {
      console.error(err)
      alert("Gagal menyimpan RFQ: " + (err.response?.data?.message || err.message))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="p-4 md:p-8 space-y-6 bg-background min-h-screen text-foreground max-w-7xl mx-auto pb-24">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border/60 pb-4">
        <div className="flex items-center gap-3">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => router.push("/purchasing")}
            className="hover:bg-muted"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Pembelian & Pengadaan</p>
            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <FileCheck className="w-6 h-6 text-indigo-600" />
              Tambah Penawaran Pembelian (RFQ)
            </h1>
          </div>
        </div>

        {/* Total Badge in Top Right */}
        <div className="text-right">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Penawaran</span>
          <span className="text-2xl font-black text-indigo-600">
            {formatCurrency(total)}
          </span>
        </div>
      </div>

      {/* Main Form Body */}
      <Card className="border border-border/80 shadow-sm bg-card">
        <CardContent className="p-6 md:p-8 space-y-8">
          
          {/* Row 1: Supplier & Email */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold flex items-center gap-1">
                  Supplier / Vendor <span className="text-rose-500">*</span>
                </Label>
                <button
                  type="button"
                  onClick={() => setSupplierModalOpen(true)}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> + Vendor Baru
                </button>
              </div>
              <Select value={supplierId} onValueChange={handleSupplierChange}>
                <SelectTrigger className="bg-background border-border">
                  <SelectValue placeholder="Pilih atau cari supplier...">{(v: any) => { const f = suppliers.find((s: any) => s.id === v); return f ? f.name : (v ? "Memuat..." : "Pilih atau cari supplier...") }}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} {s.company_name ? `(${s.company_name})` : ""}
                    </SelectItem>
                  ))}
                  {suppliers.length === 0 && (
                    <SelectItem value="none" disabled>Belum ada kontak supplier</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold">Email</Label>
              <Input 
                type="email"
                placeholder="email@supplier.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-background border-border"
              />
            </div>
          </div>

          {/* Row 2: Alamat Pengiriman/Gudang, Tgl Transaksi, Tgl Kadaluarsa, Syarat Pembayaran */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="space-y-2 md:col-span-1">
              <Label className="text-sm font-semibold">Alamat Supplier / Penagihan</Label>
              <Textarea 
                placeholder="Alamat kantor / gudang supplier..."
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                rows={3}
                className="bg-background border-border text-sm resize-none"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold flex items-center gap-1">
                Tgl. Transaksi <span className="text-rose-500">*</span>
              </Label>
              <Input 
                type="date"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                className="bg-background border-border"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold">Kadaluarsa</Label>
              <Input 
                type="date"
                value={expirationDate}
                onChange={(e) => setExpirationDate(e.target.value)}
                className="bg-background border-border"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold">Syarat Pembayaran</Label>
              <Select value={paymentTerms} onValueChange={(val) => setPaymentTerms(val || "net30")}>
                <SelectTrigger className="bg-background border-border">
                  <SelectValue placeholder="Pilih syarat pembayaran">{(v: any) => ({ cod: "COD (Bayar Tunai)", net15: "Net 15 Hari", net30: "Net 30 Hari", net60: "Net 60 Hari" } as any)[v] || "Pilih syarat pembayaran"}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cod">COD (Bayar Tunai)</SelectItem>
                  <SelectItem value="net15">Net 15 Hari</SelectItem>
                  <SelectItem value="net30">Net 30 Hari</SelectItem>
                  <SelectItem value="net60">Net 60 Hari</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Row 3: No Transaksi, Referensi Internal/Vendor, Tag, Mata Uang */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Nomor Transaksi</Label>
              <Input 
                placeholder="[Auto]"
                value={transactionNo}
                onChange={(e) => setTransactionNo(e.target.value)}
                className="bg-background border-border placeholder:text-muted-foreground/60"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold">Referensi Internal / Vendor</Label>
              <Input 
                placeholder="Misal: Nomor katalog vendor, penawaran harga..."
                value={vendorRef}
                onChange={(e) => setVendorRef(e.target.value)}
                className="bg-background border-border"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold">Tag</Label>
              <Input 
                placeholder="Pilih atau ketik tag..."
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                className="bg-background border-border"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold">Mata Uang</Label>
              <Select value={currency} onValueChange={(val) => setCurrency(val || "IDR")}>
                <SelectTrigger className="bg-background border-border">
                  <SelectValue placeholder="Mata uang" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="IDR">IDR - Indonesian Rupiah</SelectItem>
                  <SelectItem value="USD">USD - US Dollar</SelectItem>
                  <SelectItem value="EUR">EUR - Euro</SelectItem>
                  <SelectItem value="SGD">SGD - Singapore Dollar</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Checkbox: Harga termasuk pajak */}
          <div className="flex items-center space-x-2 pt-2">
            <Checkbox 
              id="taxInclusive" 
              checked={taxInclusive} 
              onCheckedChange={(checked) => setTaxInclusive(Boolean(checked))} 
            />
            <label
              htmlFor="taxInclusive"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
            >
              Harga termasuk pajak
            </label>
          </div>

          {/* Table Items */}
          <div className="border border-border rounded-lg overflow-hidden shadow-sm">
            <Table>
              <TableHeader className="bg-muted/50 border-b border-border">
                <TableRow>
                  <TableHead className="w-[240px] font-bold text-foreground">
                    <div className="flex items-center justify-between">
                      <span>Produk</span>
                      <button
                        type="button"
                        onClick={() => setProductModalOpen(true)}
                        className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 flex items-center cursor-pointer"
                        title="Tambah Produk Baru"
                      >
                        <Plus className="w-3 h-3 mr-0.5" /> + Baru
                      </button>
                    </div>
                  </TableHead>
                  <TableHead className="w-[200px] font-bold text-foreground">Deskripsi</TableHead>
                  <TableHead className="w-[100px] font-bold text-foreground text-center">Kuantitas</TableHead>
                  <TableHead className="w-[100px] font-bold text-foreground">Unit</TableHead>
                  <TableHead className="w-[150px] font-bold text-foreground text-right">Harga Satuan</TableHead>
                  <TableHead className="w-[100px] font-bold text-foreground text-center">Diskon %</TableHead>
                  <TableHead className="w-[140px] font-bold text-foreground text-center">Pajak</TableHead>
                  <TableHead className="w-[160px] font-bold text-foreground text-right">Jumlah</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item, index) => (
                  <TableRow key={item.id} className="hover:bg-muted/20">
                    {/* Produk */}
                    <TableCell className="p-2">
                      <Select 
                        value={item.product_id} 
                        onValueChange={(v) => handleItemChange(index, "product_id", v)}
                      >
                        <SelectTrigger className="h-9 bg-background border-border text-xs">
                          <SelectValue placeholder="Pilih produk...">{(v: any) => { const f = products.find((p: any) => p.id === v); return f ? `${f.name} (${f.code})` : (v ? "Memuat..." : "Pilih produk...") }}</SelectValue>
                        </SelectTrigger>
                        <SelectContent className="max-h-72">
                          {products.map((p: any) => (
                            <SelectItem key={p.id} value={p.id} className="text-xs py-1.5">
                              <div className="flex flex-col text-left">
                                <span className="font-semibold text-foreground">{p.name}</span>
                                <span className="text-[10px] text-muted-foreground">SKU: {p.code || p.sku || '-'}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>

                    {/* Deskripsi */}
                    <TableCell className="p-2">
                      <Input 
                        value={item.description}
                        onChange={(e) => handleItemChange(index, "description", e.target.value)}
                        placeholder="Deskripsi item..."
                        className="h-9 bg-background border-border text-xs"
                      />
                    </TableCell>

                    {/* Kuantitas */}
                    <TableCell className="p-2 text-center">
                      <Input 
                        type="number"
                        min="1"
                        value={item.qty}
                        onChange={(e) => handleItemChange(index, "qty", Number(e.target.value) || 0)}
                        className="h-9 bg-background border-border text-center text-xs font-semibold"
                      />
                    </TableCell>

                    {/* Unit */}
                    <TableCell className="p-2">
                      <Input 
                        value={item.unit}
                        onChange={(e) => handleItemChange(index, "unit", e.target.value)}
                        className="h-9 bg-background border-border text-xs"
                        placeholder="Pcs"
                      />
                    </TableCell>

                    {/* Harga Satuan */}
                    <TableCell className="p-2 text-right">
                      <Input 
                        type="number"
                        value={item.price}
                        onChange={(e) => handleItemChange(index, "price", Number(e.target.value) || 0)}
                        className="h-9 bg-background border-border text-right text-xs font-semibold"
                      />
                    </TableCell>

                    {/* Diskon % */}
                    <TableCell className="p-2 text-center">
                      <Input 
                        type="number"
                        min="0"
                        max="100"
                        value={item.discount_percent}
                        onChange={(e) => handleItemChange(index, "discount_percent", Number(e.target.value) || 0)}
                        className={`h-9 bg-background border-border text-center text-xs ${Number(item.discount_percent) > 100 ? 'border-rose-500 text-rose-600 font-semibold' : ''}`}
                      />
                    </TableCell>

                    {/* Pajak % */}
                    <TableCell className="p-2">
                      <Select
                        value={item.tax_percent === 0 ? "0" : String(item.tax_percent)}
                        onValueChange={(val) => {
                          if (val === "NEW_TAX") {
                            setActiveItemTaxIndex(index);
                            setTaxModalOpen(true);
                          } else {
                            handleItemChange(index, "tax_percent", parseFloat(val || "0") || 0);
                          }
                        }}
                      >
                        <SelectTrigger className="h-9 bg-background border-border text-xs w-full">
                          <SelectValue placeholder="Pilih pajak">
                            {(val: any) => {
                              const f = availableTaxes.find(t => String(t.rate) === String(val));
                              if (f) return `${f.name} (${f.rate}%)`;
                              if (val && val !== "0") return `${val}%`;
                              return "Bebas Pajak (0%)";
                            }}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border">
                          {availableTaxes.map((t) => (
                            <SelectItem key={t.id} value={String(t.rate)} className="cursor-pointer py-2 text-xs">
                              <div className="flex flex-col">
                                <span className="font-semibold">{t.name}</span>
                                <span className="text-[10px] text-muted-foreground">{t.rate}%</span>
                              </div>
                            </SelectItem>
                          ))}
                          <div
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setActiveItemTaxIndex(index);
                              setTaxModalOpen(true);
                            }}
                            className="p-2 text-xs text-indigo-600 font-semibold hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer border-t border-border flex items-center gap-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" /> Tambah pajak baru
                          </div>
                        </SelectContent>
                      </Select>
                    </TableCell>

                    {/* Jumlah */}
                    <TableCell className="p-2 text-right font-bold text-xs text-foreground">
                      {formatCurrency(item.total)}
                    </TableCell>

                    {/* Remove */}
                    <TableCell className="p-2 text-center">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeRow(index)}
                        disabled={items.length === 1}
                        className="h-8 w-8 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {/* Add Row Button */}
            <div className="p-3 bg-muted/20 border-t border-border flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                onClick={addRow}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 border-indigo-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
              >
                <Plus className="w-3.5 h-3.5 mr-1.5" />
                Tambah Baris
              </Button>
            </div>
          </div>

          {/* Bottom Grid: Left (Pesan, Memo, Lampiran) & Right (Subtotal & Total calculation) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
            {/* Left Inputs */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Pesan</Label>
                <Textarea 
                  placeholder="Ketik pesan atau catatan untuk supplier..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={3}
                  className="bg-background border-border text-sm resize-none"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-semibold">Memo Internal</Label>
                <Textarea 
                  placeholder="Catatan internal yang tidak terlihat di penawaran cetak..."
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  rows={2}
                  className="bg-background border-border text-sm resize-none"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-semibold flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-muted-foreground" />
                  Lampiran
                </Label>
                <div className="border border-dashed border-border rounded-lg p-4 text-center hover:bg-muted/30 cursor-pointer transition-colors">
                  <p className="text-xs text-muted-foreground">Seret dan lepas file di sini, atau telusuri file</p>
                  <p className="text-[11px] text-muted-foreground/70 mt-1">Ukuran maks: 10MB (PDF, PNG, JPG)</p>
                </div>
              </div>
            </div>

            {/* Right Summary Calculations */}
            <div className="bg-muted/20 border border-border rounded-xl p-6 space-y-3.5">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Subtotal Bruto</span>
                <span className="font-semibold text-foreground">{formatCurrency(grossSubtotal)}</span>
              </div>

              {lineDiscountTotal > 0 && (
                <div className="flex justify-between items-center text-sm text-emerald-600">
                  <span>Diskon Per Baris</span>
                  <span className="font-semibold">- {formatCurrency(lineDiscountTotal)}</span>
                </div>
              )}

              {/* Global Discount Input */}
              <div className="flex items-center justify-between gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Diskon Tambahan</span>
                  <div className="flex border border-border rounded-md overflow-hidden text-xs">
                    <button
                      type="button"
                      onClick={() => setDiscountType("percent")}
                      className={`px-2 py-1 ${discountType === "percent" ? "bg-indigo-600 text-white font-bold" : "bg-background text-muted-foreground"}`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscountType("amount")}
                      className={`px-2 py-1 ${discountType === "amount" ? "bg-indigo-600 text-white font-bold" : "bg-background text-muted-foreground"}`}
                    >
                      Rp
                    </button>
                  </div>
                </div>
                <div className="w-32">
                  <Input 
                    type="number"
                    min="0"
                    max={discountType === "percent" ? 100 : grossSubtotal}
                    value={globalDiscountVal}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setGlobalDiscountVal(discountType === "percent" ? Math.min(100, Math.max(0, val)) : Math.max(0, val));
                    }}
                    className="h-8 text-right bg-background border-border text-xs"
                  />
                </div>
              </div>

              {globalDiscount > 0 && (
                <div className="flex justify-between items-center text-xs text-emerald-600">
                  <span>Potongan Tambahan</span>
                  <span className="font-semibold">- {formatCurrency(globalDiscount)}</span>
                </div>
              )}

              <div className="flex justify-between items-center text-xs text-muted-foreground pt-1 border-t border-border/40">
                <span>Dasar Pengenaan Pajak (DPP)</span>
                <span className="font-medium text-foreground">{formatCurrency(taxableBaseTotal)}</span>
              </div>

              <div className="flex justify-between items-center text-sm text-foreground">
                <span className="text-muted-foreground">PPN {taxInclusive ? "(Termasuk)" : "(Ditambahkan)"}</span>
                <span className="font-semibold">{formatCurrency(lineTaxTotal)}</span>
              </div>

              <div className="border-t border-border pt-4 flex justify-between items-center">
                <span className="text-base font-bold text-foreground">Total Penawaran</span>
                <span className="text-xl font-black text-indigo-600">
                  {formatCurrency(total)}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons: Batalkan, Simpan Draf, Buat dan Kirim */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-6 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/purchasing")}
              disabled={submitting}
              className="w-full sm:w-auto"
            >
              Batalkan
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleSave("DRAFT")}
              disabled={submitting}
              className="w-full sm:w-auto font-medium"
            >
              {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Simpan Draf
            </Button>
            <Button
              type="button"
              onClick={() => handleSave("SENT")}
              disabled={submitting}
              className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-md"
            >
              {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Buat & Kirim Penawaran
            </Button>
          </div>

        </CardContent>
      </Card>

      {/* Quick Add Modals */}
      <QuickAddCustomerModal
        open={supplierModalOpen}
        onOpenChange={setSupplierModalOpen}
        isSupplier={true}
        onSuccess={(newSupplier) => {
          setSuppliers(prev => [newSupplier, ...prev])
          setSupplierId(newSupplier.id)
          if (newSupplier.email) setEmail(newSupplier.email)
          if (newSupplier.address) setBillingAddress(newSupplier.address)
        }}
      />

      <QuickAddProductModal
        open={productModalOpen}
        onOpenChange={setProductModalOpen}
        onSuccess={(newProd) => {
          setProducts(prev => [newProd, ...prev])
          const emptyIndex = items.findIndex(it => !it.product_id)
          if (emptyIndex !== -1) {
            handleItemChange(emptyIndex, "product_id", newProd.id)
          } else {
            setItems(prev => [
              ...prev,
              {
                id: Date.now(),
                product_id: newProd.id,
                description: newProd.name,
                qty: 1,
                unit: typeof newProd.unit === 'object' && newProd.unit !== null ? (newProd.unit.name || "Pcs") : (newProd.unit || "Pcs"),
                price: Number(newProd.purchase_price || newProd.cost_price || 0),
                discount_percent: 0,
                tax_percent: 0,
                total: Number(newProd.purchase_price || newProd.cost_price || 0)
              }
            ])
          }
        }}
      />

      <QuickAddTaxModal
        open={taxModalOpen}
        onOpenChange={setTaxModalOpen}
        onSuccess={(newTax) => {
          setAvailableTaxes(prev => [...prev, newTax])
          if (activeItemTaxIndex !== null) {
            handleItemChange(activeItemTaxIndex, "tax_percent", newTax.rate)
            setActiveItemTaxIndex(null)
          }
        }}
      />

    </div>
  )
}
