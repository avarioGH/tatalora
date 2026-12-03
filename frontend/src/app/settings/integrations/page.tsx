"use client"

import { useState, useEffect } from"react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from"@/components/ui/card"
import { Button } from"@/components/ui/button"
import { Input } from"@/components/ui/input"
import { Label } from"@/components/ui/label"
import { AlertCircle, CheckCircle2, ShoppingBag, RefreshCw } from"lucide-react"
import { api } from"@/lib/api"
import { Alert, AlertDescription, AlertTitle } from"@/components/ui/alert"

export default function IntegrationsPage() {
 const [loading, setLoading] = useState(true)
 const [saving, setSaving] = useState(false)
 const [syncing, setSyncing] = useState(false)
 const [status, setStatus] = useState<any>(null)
 
 const [formData, setFormData] = useState({
 partnerId:"",
 partnerKey:""
 })

 // TikTok Shop & Tokopedia State
 const [tiktokStatus, setTiktokStatus] = useState<any>(null)
 const [tiktokForm, setTiktokForm] = useState({
 appKey: "6lo0mtthr7v89",
 appSecret: "",
 serviceId: "7701552447786043188"
 })
 const [tiktokSaving, setTiktokSaving] = useState(false)
 const [tiktokSyncing, setTiktokSyncing] = useState(false)

 useEffect(() => {
   if (typeof window !== 'undefined') {
     const params = new URLSearchParams(window.location.search)
     const code = params.get('code')
     if (code) {
       api.post('/integrations/tiktok/callback', { code })
         .then(() => api.post('/integrations/tiktok/sync'))
         .then(() => {
           alert('Toko TikTok & Tokopedia berhasil terhubung dan data sedang disinkronkan!')
           window.history.replaceState({}, '', '/settings/integrations')
           fetchStatus()
         })
         .catch((err) => {
           alert('Gagal menghubungkan TikTok: ' + (err.response?.data?.message || err.message))
         })
     } else {
       fetchStatus()
     }
   } else {
     fetchStatus()
   }
 }, [])

 const fetchStatus = async () => {
 try {
 setLoading(true)
 const [res, ttRes] = await Promise.all([
   api.get('/integrations/shopee/status').catch(() => ({ data: null })),
   api.get('/integrations/tiktok/status').catch(() => ({ data: null }))
 ])
 if (res?.data) {
   setStatus(res.data)
   if (res.data.partnerId) {
     setFormData(prev => ({ ...prev, partnerId: res.data.partnerId }))
   }
 }
 if (ttRes?.data) {
   setTiktokStatus(ttRes.data)
   setTiktokForm(prev => ({
     ...prev,
     appKey: ttRes.data.appKey || "6lo0mtthr7v89",
     serviceId: ttRes.data.serviceId || "7701552447786043188"
   }))
 }
 } catch (e) {
 console.error(e)
 } finally {
 setLoading(false)
 }
 }

 const handleSaveTiktok = async (e: React.FormEvent) => {
   e.preventDefault()
   try {
     setTiktokSaving(true)
     await api.post('/integrations/tiktok/save-credentials', tiktokForm)
     alert('Kredensial TikTok Shop & Tokopedia berhasil disimpan!')
     fetchStatus()
   } catch (e: any) {
     alert('Gagal menyimpan kredensial TikTok: ' + (e.response?.data?.message || e.message))
   } finally {
     setTiktokSaving(false)
   }
 }

 const handleConnectTiktok = async () => {
   try {
     const res = await api.post('/integrations/tiktok/auth-url')
     if (res.data.authUrl) {
       window.open(res.data.authUrl, '_blank')
     }
   } catch (e: any) {
     alert('Gagal membuat URL otorisasi TikTok: ' + (e.response?.data?.message || e.message))
   }
 }

 const handleSyncTiktok = async () => {
   try {
     setTiktokSyncing(true)
     const res = await api.post('/integrations/tiktok/sync')
     alert(res.data.message || 'Sinkronisasi TikTok & Tokopedia selesai!')
     fetchStatus()
   } catch (e: any) {
     alert('Gagal sinkronisasi TikTok: ' + (e.response?.data?.message || e.message))
   } finally {
     setTiktokSyncing(false)
   }
 }

 const handleSaveCredentials = async (e: React.FormEvent) => {
 e.preventDefault()
 try {
 setSaving(true)
 await api.post('/integrations/shopee/save-credentials', formData)
 alert("Kredensial berhasil disimpan.")
 fetchStatus()
 } catch (e) {
 console.error(e)
 alert("Gagal menyimpan kredensial.")
 } finally {
 setSaving(false)
 }
 }

 const handleConnect = async () => {
 try {
 const res = await api.post('/integrations/shopee/auth-url')
 if (res.data.url) {
 // In a real app, we would redirect the user:
 // window.location.href = res.data.url
 // For demonstration, we will simulate the callback success directly
 alert(`Sistem akan mengarahkan Anda ke: \n${res.data.url}\n\n(Simulasi: Otorisasi berhasil!)`)
 await api.post('/integrations/shopee/callback', { code: 'mock_code', shop_id: 'mock_shop_123' })
 fetchStatus()
 }
 } catch (e: any) {
 alert(e.response?.data?.message ||"Gagal mendapatkan URL Otorisasi.")
 }
 }

 const handleSync = async () => {
 try {
 setSyncing(true)
 const res = await api.post('/integrations/shopee/sync-orders')
 alert(`Sinkronisasi berhasil! ${res.data.synced_orders} pesanan ditarik sebesar Rp ${res.data.total_amount.toLocaleString('id-ID')}`)
 } catch (e: any) {
 alert(e.response?.data?.message ||"Gagal melakukan sinkronisasi.")
 } finally {
 setSyncing(false)
 }
 }

 return (
 <div className="space-y-6 max-w-4xl mx-auto pb-10 animate-in fade-in duration-500">
 <div>
 <h1 className="text-[28px] font-bold tracking-tight text-foreground">Integrasi Sistem</h1>
 <p className="text-muted-foreground">Hubungkan TATALORA ERP dengan platform pihak ketiga.</p>
 </div>

 <Card className="border-t-4 border-t-orange-500 shadow-md">
 <CardHeader className="flex flex-row items-center justify-between pb-2">
 <div className="space-y-1">
 <CardTitle className="flex items-center gap-2">
 <ShoppingBag className="w-5 h-5 text-orange-500" />
 Shopee Open Platform
 </CardTitle>
 <CardDescription>Otomatisasi penarikan pesanan dan mutasi saldo Shopee ke Modul Keuangan.</CardDescription>
 </div>
 {status?.isConnected ? (
 <span className="flex items-center text-sm font-medium text-primary bg-emerald-50 px-2 py-1 rounded-md">
 <CheckCircle2 className="w-4 h-4 mr-1" /> Terhubung
 </span>
 ) : (
 <span className="flex items-center text-sm font-medium text-muted-foreground bg-muted/50 px-2 py-1 rounded-md">
 <AlertCircle className="w-4 h-4 mr-1" /> Belum Terhubung
 </span>
 )}
 </CardHeader>
 <CardContent className="space-y-6 pt-4">
 
 {!status?.isConnected && (
 <Alert>
 <AlertCircle className="h-4 w-4" />
 <AlertTitle>Penting</AlertTitle>
 <AlertDescription>
 Anda memerlukan Partner ID dan Partner Key dari Shopee Open Platform Console. Jika Anda belum disetujui, Anda tetap bisa menyimpan kredensial dan melakukan simulasi sinkronisasi.
 </AlertDescription>
 </Alert>
 )}

 <form onSubmit={handleSaveCredentials} className="space-y-4 border p-4 rounded-lg bg-muted/30/50">
 <h3 className="font-medium text-sm">Pengaturan Kredensial API</h3>
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 <div className="space-y-2">
 <Label>Partner ID</Label>
 <Input 
 placeholder="Masukkan Partner ID"
 value={formData.partnerId}
 onChange={e => setFormData({...formData, partnerId: e.target.value})}
 required
 disabled={status?.isConnected}
 />
 </div>
 <div className="space-y-2">
 <Label>Partner Key</Label>
 <Input 
 type="password"
 placeholder="Masukkan Partner Key"
 value={formData.partnerKey}
 onChange={e => setFormData({...formData, partnerKey: e.target.value})}
 required
 disabled={status?.isConnected}
 />
 </div>
 </div>
 
 {!status?.isConnected && (
 <div className="flex justify-end pt-2">
 <Button type="submit" disabled={saving}>
 {saving ? 'Menyimpan...' : 'Simpan Kredensial'}
 </Button>
 </div>
 )}
 </form>

 {status?.isConfigured && !status?.isConnected && (
 <div className="bg-orange-50 dark:bg-orange-950/30 p-4 rounded-lg border border-orange-100 dark:border-orange-900 flex flex-col items-center text-center space-y-3">
 <p className="text-sm text-orange-800 dark:text-orange-200">
 Kredensial tersimpan. Langkah selanjutnya adalah melakukan otorisasi toko Anda di Shopee.
 </p>
 <Button onClick={handleConnect} className="bg-orange-500 hover:bg-orange-600 text-white">
 Otorisasi Akun Shopee Sekarang
 </Button>
 </div>
 )}

 {status?.isConnected && (
 <div className="space-y-4">
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 <div className="border rounded-lg p-3">
 <p className="text-xs text-muted-foreground">Shop ID Terhubung</p>
 <p className="font-mono font-medium">{status.shopId}</p>
 </div>
 <div className="border rounded-lg p-3">
 <p className="text-xs text-muted-foreground">Status Sinkronisasi</p>
 <p className="font-medium text-primary">Aktif (Setiap 1 Jam)</p>
 </div>
 </div>
 
 <div className="flex justify-end pt-4 border-t">
 <Button onClick={handleSync} disabled={syncing} variant="outline" className="flex items-center gap-2">
 <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
 {syncing ? 'Menarik Data...' : 'Tarik Data Manual'}
 </Button>
 </div>
 </div>
 )}

 </CardContent>
 </Card>

 {/* TikTok Shop & Tokopedia Open Platform */}
 <Card className="border border-border bg-card">
   <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
     <div className="flex items-center space-x-3">
       <div className="p-2 bg-slate-900 dark:bg-slate-800 rounded-lg text-white">
         <ShoppingBag className="w-6 h-6" />
       </div>
       <div>
         <CardTitle className="text-xl">TikTok Shop &amp; Tokopedia</CardTitle>
         <CardDescription>Sinkronisasi pesanan, produk, dan laporan keuangan toko TikTok Shop &amp; Tokopedia secara otomatis</CardDescription>
       </div>
     </div>
     <div>
       {tiktokStatus?.isConnected ? (
         <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
           <CheckCircle2 className="w-4 h-4 mr-1.5" /> Terhubung ({tiktokStatus.shopName})
         </span>
       ) : (
         <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-muted text-muted-foreground">
           <AlertCircle className="w-4 h-4 mr-1.5" /> Belum Terhubung
         </span>
       )}
     </div>
   </CardHeader>
   <CardContent className="pt-4 space-y-6">
     <form onSubmit={handleSaveTiktok} className="space-y-4">
       <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
         <div className="space-y-2">
           <Label htmlFor="ttAppKey">App Key</Label>
           <Input
             id="ttAppKey"
             value={tiktokForm.appKey}
             onChange={e => setTiktokForm({ ...tiktokForm, appKey: e.target.value })}
             required
             disabled={tiktokStatus?.isConnected}
           />
         </div>
         <div className="space-y-2">
           <Label htmlFor="ttServiceId">Service ID</Label>
           <Input
             id="ttServiceId"
             value={tiktokForm.serviceId}
             onChange={e => setTiktokForm({ ...tiktokForm, serviceId: e.target.value })}
             required
             disabled={tiktokStatus?.isConnected}
           />
         </div>
         <div className="space-y-2">
           <Label htmlFor="ttAppSecret">App Secret</Label>
           <Input
             id="ttAppSecret"
             type="password"
             placeholder="Masukkan App Secret dari TikTok Partner Center"
             value={tiktokForm.appSecret}
             onChange={e => setTiktokForm({ ...tiktokForm, appSecret: e.target.value })}
             required
             disabled={tiktokStatus?.isConnected}
           />
         </div>
       </div>

       {!tiktokStatus?.isConnected && (
         <div className="flex flex-wrap justify-end gap-2 pt-2">
           <Button type="button" onClick={handleConnectTiktok} className="bg-slate-900 hover:bg-slate-800 text-white">
             Hubungkan Toko TikTok &amp; Tokopedia (1-Klik)
           </Button>
         </div>
       )}
     </form>

     {tiktokStatus?.isConnected && (
       <div className="flex justify-end pt-4 border-t">
         <Button onClick={handleSyncTiktok} disabled={tiktokSyncing} variant="outline" className="flex items-center gap-2">
           <RefreshCw className={`w-4 h-4 ${tiktokSyncing ? 'animate-spin' : ''}`} />
           {tiktokSyncing ? 'Menarik Data...' : 'Tarik Data Pesanan & Keuangan'}
         </Button>
       </div>
     )}
   </CardContent>
 </Card>

 <Card className="border border-border bg-card">
   <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
     <div>
       <CardTitle className="text-lg font-bold">Coretax &amp; e-Faktur DJP</CardTitle>
       <CardDescription>
         Kesiapan ekspor faktur pajak keluaran &amp; bukti potong PPh (XML/CSV) sesuai skema Direktorat Jenderal Pajak.
       </CardDescription>
     </div>
     <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
       Siap Ekspor (CSV/XML)
     </span>
   </CardHeader>
   <CardContent className="pt-4">
     <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
       <div className="border rounded-lg p-3 bg-muted/20">
         <p className="text-xs text-muted-foreground">Skema PPN Berlaku</p>
         <p className="font-medium mt-0.5">PMK 131/2024 (PPN 11% &amp; 12% DPP 11/12)</p>
       </div>
       <div className="border rounded-lg p-3 bg-muted/20">
         <p className="text-xs text-muted-foreground">Bukti Potong Unifikasi</p>
         <p className="font-medium mt-0.5">PPh 21, PPh 23, &amp; PPh 4(2) Final</p>
       </div>
     </div>
   </CardContent>
 </Card>
 </div>
 )
}
