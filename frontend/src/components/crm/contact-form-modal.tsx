"use client"

import React, { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  UserPlus,
  BookOpen,
  LayoutGrid,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Pin,
  Info,
  X,
  Loader2,
  Landmark
} from "lucide-react"
import { api } from "@/lib/api"
import { cachedGet } from "@/lib/data-cache"

interface ContactFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: (createdContact: any) => void
  defaultRole?: "CUSTOMER" | "VENDOR" | "BOTH" | string
  title?: string
}

export function ContactFormModal({
  open,
  onOpenChange,
  onSuccess,
  defaultRole = "CUSTOMER",
  title = "Kontak baru",
}: ContactFormModalProps) {
  const [saving, setSaving] = useState(false)
  const [infoUmumOpen, setInfoUmumOpen] = useState(true)
  const [bankOpen, setBankOpen] = useState(false)
  const [pemetaanOpen, setPemetaanOpen] = useState(true)

  // Contact Groups
  const [customGroups, setCustomGroups] = useState<string[]>([])
  const [glAccounts, setGlAccounts] = useState<any[]>([])

  // Form State
  const [displayName, setDisplayName] = useState("")
  const [contactGroup, setContactGroup] = useState<string>(
    defaultRole === "VENDOR" ? "Vendor" : defaultRole === "BOTH" ? "Pelanggan & Vendor" : "Pelanggan"
  )

  // Info Umum
  const [firstName, setFirstName] = useState("")
  const [middleName, setMiddleName] = useState("")
  const [lastName, setLastName] = useState("")
  const [mobilePhone, setMobilePhone] = useState("")
  const [identityType, setIdentityType] = useState("ktp")
  const [identityNumber, setIdentityNumber] = useState("")
  const [email, setEmail] = useState("")
  const [otherInfo, setOtherInfo] = useState("")
  const [companyName, setCompanyName] = useState("")
  const [phone, setPhone] = useState("")
  const [fax, setFax] = useState("")
  const [npwp, setNpwp] = useState("")
  const [address, setAddress] = useState("")

  // Bank Accounts
  const [bankAccounts, setBankAccounts] = useState<
    { bank_name: string; account_number: string; account_holder: string }[]
  >([])

  // Pemetaan Akun & Termin
  const [receivableAccountId, setReceivableAccountId] = useState("")
  const [payableAccountId, setPayableAccountId] = useState("")
  const [enableMaxReceivable, setEnableMaxReceivable] = useState(false)
  const [maxReceivable, setMaxReceivable] = useState("")
  const [enableMaxPayable, setEnableMaxPayable] = useState(false)
  const [maxPayable, setMaxPayable] = useState("")
  const [paymentTerms, setPaymentTerms] = useState("Net 30")

  useEffect(() => {
    if (open) {
      setContactGroup(
        defaultRole === "VENDOR" ? "Vendor" : defaultRole === "BOTH" ? "Pelanggan & Vendor" : "Pelanggan"
      )
      // Load custom groups
      try {
        const saved = localStorage.getItem("tatalora_contact_groups")
        if (saved) {
          const parsed = JSON.parse(saved)
          if (Array.isArray(parsed)) setCustomGroups(parsed)
        }
      } catch (e) {}

      // Load GL Accounts
      cachedGet("/gl/accounts")
        .then((res) => {
          const list = Array.isArray(res) ? res : res?.data || []
          setGlAccounts(list)
          if (list.length > 0) {
            const ar = list.find(
              (a: any) =>
                a.account_code?.includes("1-10100") ||
                a.account_code?.includes("1-1200") ||
                a.account_name?.toLowerCase().includes("piutang")
            )
            const ap = list.find(
              (a: any) =>
                a.account_code?.includes("2-20100") ||
                a.account_code?.includes("2-1100") ||
                a.account_name?.toLowerCase().includes("hutang usaha")
            )
            if (ar && !receivableAccountId) setReceivableAccountId(ar.id)
            if (ap && !payableAccountId) setPayableAccountId(ap.id)
          }
        })
        .catch(() => {})
    }
  }, [open, defaultRole])

  const resetForm = () => {
    setDisplayName("")
    setFirstName("")
    setMiddleName("")
    setLastName("")
    setMobilePhone("")
    setIdentityType("ktp")
    setIdentityNumber("")
    setEmail("")
    setOtherInfo("")
    setCompanyName("")
    setPhone("")
    setFax("")
    setNpwp("")
    setAddress("")
    setBankAccounts([])
    setEnableMaxReceivable(false)
    setMaxReceivable("")
    setEnableMaxPayable(false)
    setMaxPayable("")
    setPaymentTerms("Net 30")
  }

  const handleAddBank = () => {
    setBankOpen(true)
    setBankAccounts([
      ...bankAccounts,
      { bank_name: "", account_number: "", account_holder: "" },
    ])
  }

  const handleRemoveBank = (idx: number) => {
    setBankAccounts(bankAccounts.filter((_, i) => i !== idx))
  }

  const handleBankChange = (
    idx: number,
    field: "bank_name" | "account_number" | "account_holder",
    val: string
  ) => {
    const updated = [...bankAccounts]
    updated[idx][field] = val
    setBankAccounts(updated)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!displayName.trim()) {
      alert("Nama Tampilan wajib diisi!")
      return
    }

    setSaving(true)
    try {
      let roles: string[] = ["CUSTOMER"]
      if (contactGroup === "Vendor") {
        roles = ["VENDOR", "SUPPLIER"]
      } else if (contactGroup === "Pelanggan & Vendor") {
        roles = ["CUSTOMER", "VENDOR", "SUPPLIER"]
      } else if (contactGroup !== "Pelanggan") {
        roles = [contactGroup.toUpperCase()]
      }

      const payload = {
        name: displayName.trim(),
        roles,
        first_name: firstName.trim() || null,
        middle_name: middleName.trim() || null,
        last_name: lastName.trim() || null,
        mobile_phone: mobilePhone.trim() || null,
        phone: phone.trim() || mobilePhone.trim() || null,
        identity_type: identityType,
        identity_number: identityNumber.trim() || null,
        email: email.trim() || null,
        other_info: otherInfo.trim() || null,
        company_name: companyName.trim() || null,
        fax: fax.trim() || null,
        tax_id: npwp.trim() || null,
        address: address.trim() || null,
        bank_accounts: bankAccounts.filter((b) => b.bank_name || b.account_number),
        receivable_account_id: receivableAccountId || null,
        payable_account_id: payableAccountId || null,
        max_receivable: enableMaxReceivable && maxReceivable ? Number(maxReceivable) : null,
        max_payable: enableMaxPayable && maxPayable ? Number(maxPayable) : null,
        payment_terms: paymentTerms,
      }

      const res = await api.post("/customers", payload)
      const created = res.data?.data || res.data
      resetForm()
      onOpenChange(false)
      if (onSuccess) onSuccess(created)
    } catch (err: any) {
      alert("Gagal menyimpan kontak: " + (err.response?.data?.message || err.message))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-0 gap-0 bg-background border-border">
        <DialogHeader className="px-6 py-4 border-b border-border flex flex-row items-center justify-between sticky top-0 bg-background z-20">
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Main Form */}
            <div className="lg:col-span-8 space-y-6">
              {/* Info kontak */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-primary font-semibold text-base">
                  <UserPlus className="h-5 w-5" />
                  <span>Info kontak</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                  <Label className="sm:col-span-4 text-sm font-medium flex items-center gap-1">
                    Nama Tampilan <span className="text-red-500">*</span>
                    <span title="Nama yang akan ditampilkan di faktur dan daftar kontak">
                      <Info className="h-3.5 w-3.5 text-muted-foreground" />
                    </span>
                  </Label>
                  <div className="sm:col-span-8">
                    <Input
                      required
                      placeholder="Nama"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                  <Label className="sm:col-span-4 text-sm font-medium">Grup Kontak</Label>
                  <div className="sm:col-span-8">
                    <select
                      value={contactGroup}
                      onChange={(e) => setContactGroup(e.target.value)}
                      className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="Pelanggan">Pelanggan</option>
                      <option value="Vendor">Vendor / Supplier</option>
                      <option value="Pelanggan & Vendor">Pelanggan & Vendor</option>
                      {customGroups.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <hr className="border-border" />

              {/* Info umum */}
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setInfoUmumOpen(!infoUmumOpen)}
                  className="w-full flex items-center justify-between text-primary font-semibold text-base"
                >
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5" />
                    <span>Info umum</span>
                  </div>
                  {infoUmumOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>

                {infoUmumOpen && (
                  <div className="space-y-3 pt-1">
                    {/* Nama lengkap */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">Nama lengkap</Label>
                      <div className="sm:col-span-8 grid grid-cols-3 gap-2">
                        <Input
                          placeholder="Nama depan"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                        />
                        <Input
                          placeholder="Nama tengah"
                          value={middleName}
                          onChange={(e) => setMiddleName(e.target.value)}
                        />
                        <Input
                          placeholder="Nama belakang"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Nomor handphone */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">Nomor handphone</Label>
                      <div className="sm:col-span-8">
                        <Input
                          placeholder="Contoh: 081 2 9374 546"
                          value={mobilePhone}
                          onChange={(e) => setMobilePhone(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Identitas */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">Identitas</Label>
                      <div className="sm:col-span-8 flex gap-2">
                        <select
                          value={identityType}
                          onChange={(e) => setIdentityType(e.target.value)}
                          className="w-28 h-9 rounded-md border border-input bg-background px-2 py-1 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="ktp">KTP</option>
                          <option value="sim">SIM</option>
                          <option value="paspor">Paspor</option>
                        </select>
                        <Input
                          placeholder="Nomor ID"
                          value={identityNumber}
                          onChange={(e) => setIdentityNumber(e.target.value)}
                          className="flex-1"
                        />
                      </div>
                    </div>

                    {/* Email */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">Email</Label>
                      <div className="sm:col-span-8">
                        <Input
                          type="email"
                          placeholder="Enter email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Info Lain */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">Info Lain</Label>
                      <div className="sm:col-span-8">
                        <Input
                          placeholder="Info lain"
                          value={otherInfo}
                          onChange={(e) => setOtherInfo(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Nama Perusahaan */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">Nama Perusahaan</Label>
                      <div className="sm:col-span-8">
                        <Input
                          placeholder="Nama perusahaan"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Nomor telepon */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">Nomor telepon</Label>
                      <div className="sm:col-span-8">
                        <Input
                          placeholder="Contoh: (012) 3456789"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Fax */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">Fax</Label>
                      <div className="sm:col-span-8">
                        <Input
                          placeholder="Contoh: 0812 3456 78910"
                          value={fax}
                          onChange={(e) => setFax(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* NPWP */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">NPWP</Label>
                      <div className="sm:col-span-8">
                        <Input
                          placeholder="Nomor NPWP (Opsional)"
                          value={npwp}
                          onChange={(e) => setNpwp(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Alamat */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm pt-2">Alamat</Label>
                      <div className="sm:col-span-8">
                        <textarea
                          rows={2}
                          placeholder="Alamat kantor / pengiriman / penagihan..."
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Tambah Bank Lain */}
              <div className="space-y-3">
                {bankAccounts.map((b, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg border border-border bg-muted/20 space-y-2 relative"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold flex items-center gap-1.5 text-muted-foreground">
                        <Landmark className="h-3.5 w-3.5" /> Rekening Bank #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveBank(idx)}
                        className="text-red-500 hover:text-red-600 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Input
                        placeholder="Nama Bank (mis. BCA)"
                        value={b.bank_name}
                        onChange={(e) => handleBankChange(idx, "bank_name", e.target.value)}
                      />
                      <Input
                        placeholder="Nomor Rekening"
                        value={b.account_number}
                        onChange={(e) => handleBankChange(idx, "account_number", e.target.value)}
                      />
                      <Input
                        placeholder="Atas Nama"
                        value={b.account_holder}
                        onChange={(e) => handleBankChange(idx, "account_holder", e.target.value)}
                      />
                    </div>
                  </div>
                ))}

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAddBank}
                  className="w-full border-dashed border-primary/40 text-primary hover:bg-primary/5"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Tambah bank lain
                </Button>
              </div>

              <hr className="border-border" />

              {/* Pemetaan akun */}
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setPemetaanOpen(!pemetaanOpen)}
                  className="w-full flex items-center justify-between text-primary font-semibold text-base"
                >
                  <div className="flex items-center gap-2">
                    <LayoutGrid className="h-5 w-5" />
                    <span>Pemetaan akun</span>
                  </div>
                  {pemetaanOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>

                {pemetaanOpen && (
                  <div className="space-y-4 pt-1">
                    {/* Akun piutang */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">Akun piutang</Label>
                      <div className="sm:col-span-8">
                        <select
                          value={receivableAccountId}
                          onChange={(e) => setReceivableAccountId(e.target.value)}
                          className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="">(1-10100) - Piutang Usaha (Default)</option>
                          {glAccounts.map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              ({acc.account_code}) - {acc.account_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Akun hutang */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">Akun hutang</Label>
                      <div className="sm:col-span-8">
                        <select
                          value={payableAccountId}
                          onChange={(e) => setPayableAccountId(e.target.value)}
                          className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="">(2-20100) - Hutang Usaha (Default)</option>
                          {glAccounts.map((acc) => (
                            <option key={acc.id} value={acc.id}>
                              ({acc.account_code}) - {acc.account_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Max. Receivable */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">Max. Receivable</Label>
                      <div className="sm:col-span-8 space-y-2">
                        <label className="flex items-center gap-2 cursor-pointer text-sm">
                          <Checkbox
                            checked={enableMaxReceivable}
                            onCheckedChange={(checked) => setEnableMaxReceivable(!!checked)}
                          />
                          <span>Aktifkan piutang maksimal</span>
                        </label>
                        {enableMaxReceivable && (
                          <Input
                            type="number"
                            placeholder="Masukkan batas piutang maksimal (Rp)"
                            value={maxReceivable}
                            onChange={(e) => setMaxReceivable(e.target.value)}
                          />
                        )}
                      </div>
                    </div>

                    {/* Maksimal hutang */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">Maksimal hutang</Label>
                      <div className="sm:col-span-8 space-y-2">
                        <label className="flex items-center gap-2 cursor-pointer text-sm">
                          <Checkbox
                            checked={enableMaxPayable}
                            onCheckedChange={(checked) => setEnableMaxPayable(!!checked)}
                          />
                          <span>Aktifkan hutang maksimal</span>
                        </label>
                        {enableMaxPayable && (
                          <Input
                            type="number"
                            placeholder="Masukkan batas hutang maksimal (Rp)"
                            value={maxPayable}
                            onChange={(e) => setMaxPayable(e.target.value)}
                          />
                        )}
                      </div>
                    </div>

                    {/* Syarat pembayaran utama */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 sm:gap-4">
                      <Label className="sm:col-span-4 text-sm">Syarat pembayaran utama</Label>
                      <div className="sm:col-span-8">
                        <select
                          value={paymentTerms}
                          onChange={(e) => setPaymentTerms(e.target.value)}
                          className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="Net 30">Net 30</option>
                          <option value="Net 15">Net 15</option>
                          <option value="Net 7">Net 7</option>
                          <option value="Net 60">Net 60</option>
                          <option value="COD">COD / Tunai</option>
                          <option value="Due on Receipt">Cash on Delivery / Saat Diterima</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Sidebar Callout */}
            <div className="lg:col-span-4">
              <div className="rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/70 dark:bg-blue-950/30 p-4 sticky top-20">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h4 className="font-semibold text-sm text-foreground">
                    Ketentuan pemetaan akun
                  </h4>
                  <Pin className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 rotate-45" />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Detail pemetaan akun tidak dapat diubah jika kontak sudah memiliki transaksi. Pastikan data sudah benar sebelum membuat kontak.
                </p>
              </div>
            </div>
          </div>

          {/* Sticky Bottom Footer */}
          <div className="flex items-center justify-end gap-3 pt-6 mt-6 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Batalkan
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                "Simpan Kontak"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
