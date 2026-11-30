"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function SalesInvoicesRedirect() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/sales?tab=Penagihan")
  }, [router])

  return (
    <div className="flex items-center justify-center min-h-[50vh] text-muted-foreground text-sm">
      Mengalihkan ke halaman Penagihan Penjualan...
    </div>
  )
}
