"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  MonitorSmartphone, Receipt, Clock, Settings, Maximize, Lock, LogOut, User,
  LayoutDashboard, PauseCircle, RotateCcw, Wallet, LayoutGrid, Store, Users,
  Calendar, ArrowLeftRight, CheckSquare, BarChart3, Sparkles
} from "lucide-react"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu"
import { api } from "@/lib/api"

const MANAGEMENT_LINKS = [
  { href: "/pos/onboarding", label: "Setup POS (Onboarding)", icon: Sparkles },
  { href: "/pos/outlets", label: "Manajemen Outlet", icon: Store },
  { href: "/pos/terminals", label: "Manajemen Terminal", icon: MonitorSmartphone },
  { href: "/pos/payment-config", label: "Metode Pembayaran", icon: Wallet },
  { href: "/pos/employees", label: "Karyawan Outlet", icon: Users },
  { href: "/pos/pic", label: "PIC Operasional", icon: Users },
  { href: "/pos/shift-templates", label: "Template Shift", icon: Clock },
  { href: "/pos/work-schedule", label: "Jadwal Kerja", icon: Calendar },
  { href: "/pos/attendance", label: "Absensi Kasir", icon: Clock },
  { href: "/pos/availability", label: "Ketersediaan & Cuti", icon: Calendar },
  { href: "/pos/shift-swaps", label: "Tukar Shift", icon: ArrowLeftRight },
  { href: "/pos/handovers", label: "Handover Kasir & PIC", icon: ArrowLeftRight },
  { href: "/pos/approvals", label: "Approval Center", icon: CheckSquare },
  { href: "/pos/sessions", label: "Riwayat Sesi Kasir", icon: Clock },
  { href: "/pos/reports", label: "Laporan POS", icon: BarChart3 },
]

export default function PosLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [user, setUser] = useState<any>(null)
  const [activeShift, setActiveShift] = useState<any>(null)

  useEffect(() => {
    const userStr = localStorage.getItem("erp_user")
    if (userStr) {
      setUser(JSON.parse(userStr))
    }
  }, [])

  useEffect(() => {
    api.get("/pos/shift")
      .then((res) => {
        const payload = res.data?.data || res.data
        setActiveShift(payload?.shift ?? null)
      })
      .catch(() => setActiveShift(null))
  }, [pathname])

  const handleLogout = () => {
    localStorage.removeItem("erp_token")
    localStorage.removeItem("erp_user")
    window.location.href = "/login"
  }

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.log(`Error attempting to enable full-screen mode: ${err.message}`)
      })
    } else {
      document.exitFullscreen()
    }
  }

  const isActive = (href: string, exact = false) =>
    exact ? pathname === href : pathname.startsWith(href)

  const navLinkClass = (active: boolean) =>
    `w-10 h-10 md:w-11 md:h-11 rounded-xl flex items-center justify-center transition-colors ${
      active
        ? "bg-indigo-50 text-indigo-600 shadow-sm ring-1 ring-indigo-500/20"
        : "text-muted-foreground group-hover:bg-muted"
    }`

  const navTextClass = (active: boolean) =>
    `text-[9px] md:text-[10px] text-center leading-tight ${
      active ? "font-semibold text-indigo-600" : "font-medium text-muted-foreground"
    }`

  return (
    <div className="flex h-screen w-full bg-muted/20 overflow-hidden">
      {/* Mini Sidebar */}
      <aside className="w-[68px] md:w-[82px] bg-card border-r border-border flex flex-col items-center py-4 gap-3 z-20 shadow-sm shrink-0 overflow-y-auto">
        {/* App Logo */}
        <Link
          href="/"
          className="w-10 h-10 md:w-11 md:h-11 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-md hover:bg-indigo-700 transition-colors shrink-0"
          title="Kembali ke Dashboard ERP"
        >
          T
        </Link>

        {/* Primary POS Nav Items */}
        <div className="flex flex-col gap-2.5 w-full px-1.5">
          <Link href="/pos" className="group flex flex-col items-center gap-1">
            <div className={navLinkClass(isActive("/pos", true))}>
              <LayoutDashboard className="w-5 h-5" />
            </div>
            <span className={navTextClass(isActive("/pos", true))}>Overview</span>
          </Link>

          <Link href="/pos/new-transaction" className="group flex flex-col items-center gap-1">
            <div className={navLinkClass(isActive("/pos/new-transaction", true))}>
              <MonitorSmartphone className="w-5 h-5" />
            </div>
            <span className={navTextClass(isActive("/pos/new-transaction", true))}>Kasir</span>
          </Link>

          <Link href="/pos/hold-order" className="group flex flex-col items-center gap-1">
            <div className={navLinkClass(isActive("/pos/hold-order"))}>
              <PauseCircle className="w-5 h-5" />
            </div>
            <span className={navTextClass(isActive("/pos/hold-order"))}>Hold</span>
          </Link>

          <Link href="/pos/order-history" className="group flex flex-col items-center gap-1">
            <div className={navLinkClass(isActive("/pos/order-history"))}>
              <Receipt className="w-5 h-5" />
            </div>
            <span className={navTextClass(isActive("/pos/order-history"))}>Transaksi</span>
          </Link>

          <Link href="/pos/refund" className="group flex flex-col items-center gap-1">
            <div className={navLinkClass(isActive("/pos/refund"))}>
              <RotateCcw className="w-5 h-5" />
            </div>
            <span className={navTextClass(isActive("/pos/refund"))}>Refund</span>
          </Link>

          <Link href="/pos/shift" className="group flex flex-col items-center gap-1">
            <div className={navLinkClass(isActive("/pos/shift"))}>
              <Clock className="w-5 h-5" />
            </div>
            <span className={navTextClass(isActive("/pos/shift"))}>Shift</span>
          </Link>

          <Link href="/pos/cash-drawer" className="group flex flex-col items-center gap-1">
            <div className={navLinkClass(isActive("/pos/cash-drawer"))}>
              <Wallet className="w-5 h-5" />
            </div>
            <span className={navTextClass(isActive("/pos/cash-drawer"))}>Laci Kas</span>
          </Link>
        </div>

        <div className="mt-auto flex flex-col gap-2.5 w-full px-1.5 pt-2 border-t border-border/50">
          <DropdownMenu>
            <DropdownMenuTrigger className="group flex flex-col items-center gap-1 w-full outline-none">
              <div className={navLinkClass(MANAGEMENT_LINKS.some((m) => isActive(m.href)))}>
                <LayoutGrid className="w-5 h-5" />
              </div>
              <span className={navTextClass(MANAGEMENT_LINKS.some((m) => isActive(m.href)))}>Kelola</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="end" className="w-60 max-h-[80vh] overflow-y-auto">
              <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Manajemen & Operasional POS</div>
              <DropdownMenuSeparator />
              {MANAGEMENT_LINKS.map((item) => {
                const Icon = item.icon
                return (
                  <Link key={item.href} href={item.href}>
                    <DropdownMenuItem className="cursor-pointer">
                      <Icon className="w-4 h-4 mr-2 text-muted-foreground" />
                      <span>{item.label}</span>
                    </DropdownMenuItem>
                  </Link>
                )
              })}
            </DropdownMenuContent>
          </DropdownMenu>

          <Link href="/pos/settings" className="group flex flex-col items-center gap-1">
            <div className={navLinkClass(isActive("/pos/settings"))}>
              <Settings className="w-5 h-5" />
            </div>
            <span className={navTextClass(isActive("/pos/settings"))}>Pengaturan</span>
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col w-full overflow-hidden">
        {/* POS Header */}
        <header className="h-14 bg-card border-b border-border flex items-center justify-between px-4 shrink-0">
          <div className="flex items-center gap-3">
            <div>
              <h2 className="font-semibold text-sm text-foreground">Welcome, {user?.name || "Kasir"}</h2>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {activeShift ? (
                  <>
                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
                    <span>
                      {activeShift.outlet?.name || activeShift.warehouse?.name || "Outlet Aktif"}
                      {activeShift.terminal?.name ? ` · ${activeShift.terminal.name}` : ""}
                    </span>
                  </>
                ) : (
                  <Link href="/pos/shift" className="text-amber-600 hover:underline font-medium">
                    Belum ada shift aktif · Buka Shift
                  </Link>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/pos/onboarding"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md border border-border hover:bg-muted transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>Setup POS</span>
            </Link>

            <div className="hidden md:flex items-center gap-2 text-sm text-muted-foreground">
              <span className="font-medium">
                {new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
              </span>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger className="w-8 h-8 rounded-full bg-muted flex items-center justify-center hover:bg-muted/80 transition-colors border border-border outline-none">
                <User className="w-4 h-4 text-foreground" />
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" className="w-48">
                <div className="px-2 py-1.5 text-sm font-medium">{user?.name || "Kasir"}</div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={toggleFullScreen} className="cursor-pointer">
                  <Maximize className="w-4 h-4 mr-2" /> Layar Penuh
                </DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer">
                  <Lock className="w-4 h-4 mr-2" /> Kunci Layar
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <Link href="/pos/shift">
                  <DropdownMenuItem className="cursor-pointer text-indigo-600 focus:text-indigo-600 font-medium">
                    <Clock className="w-4 h-4 mr-2" /> Kelola / Tutup Shift
                  </DropdownMenuItem>
                </Link>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-rose-600 focus:text-rose-600 font-medium">
                  <LogOut className="w-4 h-4 mr-2" /> Keluar (Logout)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto flex flex-col">
          {children}
        </div>
      </main>
    </div>
  )
}
