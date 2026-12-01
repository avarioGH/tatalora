"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { 
  Card, CardContent
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table"
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter 
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { 
  Search, Filter, Plus, Users, ChevronDown, FolderOpen, Mail, Phone, Building2, Trash2, Tag, Check, X
} from "lucide-react"
import { api } from "@/lib/api"
import { cachedGet } from "@/lib/data-cache"
import { ContactFormModal } from "@/components/crm/contact-form-modal"

export default function ContactsPage() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState("Semua")
  const [search, setSearch] = useState("")
  const [contacts, setContacts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  // Custom Groups / Categories
  const [customGroups, setCustomGroups] = useState<string[]>([])
  const [newGroupModalOpen, setNewGroupModalOpen] = useState(false)
  const [newGroupName, setNewGroupName] = useState("")
  const [contactModalOpen, setContactModalOpen] = useState(false)

  const baseTabs = ["Semua", "Pelanggan", "Vendor"]

  // Load custom groups from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("tatalora_contact_groups")
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) {
          setCustomGroups(parsed)
        }
      }
    } catch (e) {
      console.error("Failed to load contact groups:", e)
    }
  }, [])

  const saveCustomGroups = (updated: string[]) => {
    setCustomGroups(updated)
    try {
      localStorage.setItem("tatalora_contact_groups", JSON.stringify(updated))
    } catch (e) {
      console.error("Failed to save contact groups:", e)
    }
  }

  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newGroupName.trim()
    if (!trimmed) return
    const formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
    if (!baseTabs.includes(formatted) && !customGroups.includes(formatted)) {
      const updated = [...customGroups, formatted]
      saveCustomGroups(updated)
      setActiveTab(formatted)
    }
    setNewGroupName("")
    setNewGroupModalOpen(false)
  }

  const handleDeleteGroup = (groupName: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm(`Hapus kategori/grup "${groupName}"?`)) return
    const updated = customGroups.filter(g => g !== groupName)
    saveCustomGroups(updated)
    if (activeTab === groupName) {
      setActiveTab("Semua")
    }
  }

  const fetchContacts = async () => {
    setLoading(true)
    try {
      const res = await cachedGet('/customers?limit=100').catch(() => ({ data: { data: [] } }))
      const list = res.data?.data || res.data || []
      setContacts(list)

      // Also discover any extra roles that exist in the database
      const existingRoles: string[] = []
      list.forEach((c: any) => {
        const rList = Array.isArray(c.roles) ? c.roles : (c.roles ? [c.roles] : [])
        rList.forEach((r: any) => {
          const str = String(r).trim()
          const upper = str.toUpperCase()
          if (upper && upper !== 'CUSTOMER' && upper !== 'PELANGGAN' && upper !== 'VENDOR' && upper !== 'SUPPLIER') {
            const formatted = str.charAt(0).toUpperCase() + str.slice(1).toLowerCase()
            if (!existingRoles.includes(formatted)) existingRoles.push(formatted)
          }
        })
      })

      if (existingRoles.length > 0) {
        setCustomGroups(prev => {
          const merged = Array.from(new Set([...prev, ...existingRoles]))
          try {
            localStorage.setItem("tatalora_contact_groups", JSON.stringify(merged))
          } catch {}
          return merged
        })
      }
    } catch (err) {
      console.error("Error loading contacts:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchContacts()
  }, [])

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Hapus kontak ${name}?`)) return
    try {
      await api.delete(`/customers/${id}`)
      fetchContacts()
    } catch (err: any) {
      alert("Gagal menghapus kontak: " + (err.response?.data?.message || err.message))
    }
  }

  const getTypeBadge = (roles: string[] | string) => {
    const roleList = Array.isArray(roles) ? roles : (roles ? [roles] : [])
    if (roleList.length === 0) {
      return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 border-0">Pelanggan</Badge>
    }

    const isVendor = roleList.some(r => r?.toUpperCase() === 'VENDOR' || r?.toUpperCase() === 'SUPPLIER')
    const isCustomer = roleList.some(r => r?.toUpperCase() === 'CUSTOMER')
    const customRoles = roleList.filter(r => {
      const u = r?.toUpperCase()
      return u !== 'VENDOR' && u !== 'SUPPLIER' && u !== 'CUSTOMER'
    })

    if (customRoles.length > 0) {
      return (
        <div className="flex flex-wrap gap-1">
          {customRoles.map((cr, idx) => (
            <Badge key={idx} className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-0 text-[11px] font-semibold">
              {cr.charAt(0).toUpperCase() + cr.slice(1).toLowerCase()}
            </Badge>
          ))}
          {isVendor && <Badge className="bg-rose-100 text-rose-700 border-0 text-[11px]">Vendor</Badge>}
          {isCustomer && !isVendor && <Badge className="bg-blue-100 text-blue-700 border-0 text-[11px]">Pelanggan</Badge>}
        </div>
      )
    }

    if (isVendor && isCustomer) {
      return <Badge className="bg-purple-100 text-purple-700 hover:bg-purple-100 border-0">Pelanggan & Vendor</Badge>
    }
    if (isVendor) {
      return <Badge className="bg-rose-100 text-rose-700 hover:bg-rose-100 border-0">Vendor</Badge>
    }
    return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 border-0">Pelanggan</Badge>
  }

  const allTabs = [...baseTabs, ...customGroups]

  const filteredData = contacts.filter(c => {
    const matchesSearch = c.name?.toLowerCase().includes(search.toLowerCase()) ||
      c.code?.toLowerCase().includes(search.toLowerCase()) ||
      c.phone?.includes(search) ||
      c.email?.toLowerCase().includes(search.toLowerCase()) ||
      c.company_name?.toLowerCase().includes(search.toLowerCase())
    if (!matchesSearch) return false

    const roleList = Array.isArray(c.roles) ? c.roles : (c.roles ? [c.roles] : [])
    const upperRoles: string[] = roleList.map((r: any) => String(r).toUpperCase())
    const isVendor = upperRoles.some((r: string) => r === 'VENDOR' || r === 'SUPPLIER')
    const isCustomer = upperRoles.some((r: string) => r === 'CUSTOMER') || (!isVendor && upperRoles.length === 0)

    if (activeTab === "Semua") return true
    if (activeTab === "Pelanggan") return isCustomer
    if (activeTab === "Vendor") return isVendor

    // Custom tab matching
    const targetUpper = activeTab.toUpperCase()
    return upperRoles.includes(targetUpper) || upperRoles.some((r: string) => r.includes(targetUpper))
  })

  return (
    <div className="p-6 md:p-8 space-y-6 bg-background min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground flex items-center gap-3">
            <div className="p-2 bg-blue-500/10 rounded-lg">
              <Users className="h-6 w-6 text-blue-600" />
            </div>
            Daftar Kontak (Pelanggan & Vendor)
          </h1>
          <p className="text-muted-foreground mt-1">Database lengkap pelanggan, vendor, karyawan, dan grup kontak kustom terintegrasi ke seluruh ERP.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Button onClick={() => setContactModalOpen(true)} className="gap-2 bg-blue-600 hover:bg-blue-700 text-white shadow-sm font-semibold"><Plus className="h-4 w-4" /> Tambah Kontak Baru</Button>
        </div>
      </div>

      <Card className="border-0 shadow-sm ring-1 ring-border overflow-hidden bg-card">
        {/* Filter Bar with Categories */}
        <div className="p-4 border-b border-border flex flex-col md:flex-row gap-4 justify-between items-center">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Cari nama, kode (CUST/MTR), HP, atau email..." 
              className="pl-9 bg-muted border-border h-9 text-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Category Tabs & Add Group Button */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1 md:pb-0">
            {allTabs.map(tab => {
              const isCustom = !baseTabs.includes(tab)
              const isActive = activeTab === tab
              return (
                <div
                  key={tab}
                  className={`group relative flex items-center rounded-lg transition-all ${
                    isActive 
                      ? 'bg-blue-600 text-white shadow-sm font-semibold' 
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted font-medium'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className="px-3 py-1.5 text-xs whitespace-nowrap"
                  >
                    {tab}
                  </button>

                  {/* Delete custom group pill */}
                  {isCustom && (
                    <button
                      type="button"
                      onClick={(e) => handleDeleteGroup(tab, e)}
                      className={`pr-2 pl-0.5 text-xs opacity-60 hover:opacity-100 ${isActive ? 'text-white hover:text-rose-200' : 'text-muted-foreground hover:text-rose-500'}`}
                      title={`Hapus kategori ${tab}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )
            })}

            {/* + Button for Adding New Category / Group */}
            <button
              type="button"
              onClick={() => setNewGroupModalOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-dashed border-border text-muted-foreground hover:text-blue-600 hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-950/40 transition-colors whitespace-nowrap"
              title="Tambah Kategori / Grup Baru"
            >
              <Plus className="w-3.5 h-3.5 text-blue-600" />
              <span>Grup Baru</span>
            </button>
          </div>
        </div>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-12 text-center text-muted-foreground">Memuat data kontak...</div>
          ) : filteredData.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
              <div className="w-16 h-16 mb-4 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-600">
                <FolderOpen className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-bold text-foreground mb-1">Tidak ada kontak di kategori "{activeTab}"</h3>
              <p className="text-muted-foreground max-w-sm mb-4 text-xs">
                Tambahkan kontak baru dengan kategori ini atau cari kata kunci lain.
              </p>
              <Link href={`/crm/partners/create?group=${encodeURIComponent(activeTab !== 'Semua' ? activeTab : '')}`}>
                <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white shadow-sm">
                  + Tambah Kontak ke "{activeTab}"
                </Button>
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[40px]"><input type="checkbox" className="rounded border-gray-300" /></TableHead>
                  <TableHead>Kode / ID</TableHead>
                  <TableHead>Nama Kontak</TableHead>
                  <TableHead>Kategori / Tipe</TableHead>
                  <TableHead>Perusahaan</TableHead>
                  <TableHead>Telepon / WhatsApp</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Alamat</TableHead>
                  <TableHead className="text-center">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredData.map((c) => (
                  <TableRow key={c.id} className="hover:bg-muted/30">
                    <TableCell><input type="checkbox" className="rounded border-gray-300" /></TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{c.code || '-'}</TableCell>
                    <TableCell>
                      <Link href={`/crm/partners/${c.id}`} className="font-semibold text-blue-600 hover:text-blue-800 hover:underline">
                        {c.name}
                      </Link>
                    </TableCell>
                    <TableCell>{getTypeBadge(c.roles)}</TableCell>
                    <TableCell className="text-muted-foreground text-xs">{c.company_name || '-'}</TableCell>
                    <TableCell className="font-medium text-xs flex items-center gap-1.5 py-4">
                      <Phone className="w-3 h-3 text-emerald-600" /> {c.phone || '-'}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {c.email ? <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {c.email}</span> : '-'}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate" title={c.address}>
                      {c.address || '-'}
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Link href={`/crm/partners/${c.id}`}>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-blue-600 hover:text-blue-800 hover:bg-blue-50 h-8 text-xs font-medium"
                          >
                            Detail / Ubah
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(c.id, c.name)}
                          className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 h-8 w-8"
                          title="Hapus Kontak"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Modal Tambah Kategori / Grup Baru */}
      <Dialog open={newGroupModalOpen} onOpenChange={setNewGroupModalOpen}>
        <DialogContent className="sm:max-w-[420px] bg-card border-border">
          <form onSubmit={handleAddGroup}>
            <DialogHeader className="pb-3 border-b border-border">
              <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
                <Tag className="w-4 h-4 text-blue-600" /> Tambah Kategori / Grup Kontak
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Nama Kategori / Grup <span className="text-rose-500">*</span></Label>
                <Input 
                  placeholder="Misal: Karyawan, Ekspedisi, Reseller, Agen..." 
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  required
                  autoFocus
                  className="bg-background"
                />
                <p className="text-[11px] text-muted-foreground">
                  Kategori ini akan langsung muncul sebagai tab filter dan dapat dipilih saat membuat atau mengedit kontak.
                </p>
              </div>

              {/* Rekomendasi Cepat */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] font-semibold text-muted-foreground">Pilihan Populer:</span>
                <div className="flex flex-wrap gap-1.5">
                  {["Karyawan", "Ekspedisi", "Reseller", "Agen", "Investor", "Distributor"].map(item => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setNewGroupName(item)}
                      className="text-xs px-2.5 py-1 rounded-md bg-muted hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/40 text-foreground transition-colors"
                    >
                      + {item}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <DialogFooter className="pt-3 border-t border-border flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setNewGroupModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                Simpan Kategori
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ContactFormModal
        open={contactModalOpen}
        onOpenChange={setContactModalOpen}
        onSuccess={() => fetchContacts()}
      />
    </div>
  )
}





