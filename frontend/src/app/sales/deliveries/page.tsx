"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function DeliveriesRedirect() {
  const router = useRouter()
  useEffect(() => {
    router.replace("/sales?tab=Pengiriman")
  }, [router])

  return (
    <div className="flex items-center justify-center min-h-[50vh] text-muted-foreground text-sm">
      Mengalihkan ke halaman Pengiriman...
    </div>
  )
}
