"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function SalesOrdersRedirect() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/sales?tab=Pesanan")
  }, [router])

  return (
    <div className="flex items-center justify-center min-h-[50vh] text-muted-foreground text-sm">
      Mengalihkan ke halaman Pesanan Penjualan...
    </div>
  )
}
