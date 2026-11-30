"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function PurchaseReceiptsRedirect() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/purchasing?tab=Penerimaan")
  }, [router])

  return (
    <div className="flex items-center justify-center min-h-[50vh] text-muted-foreground text-sm">
      Mengalihkan ke halaman Penerimaan Barang (GRN)...
    </div>
  )
}
