"use client";

import React, { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosRefundPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    salesOrderId: "",
    refundAmount: "",
    reason: "",
    disposition: "RESTOCK",
  });

  const loadOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/pos/history");
      setOrders(res.data?.data || res.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load completed orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      await api.post("/pos/refunds", {
        salesOrderId: form.salesOrderId,
        refundAmount: Number(form.refundAmount),
        reason: form.reason,
        disposition: form.disposition,
      });
      setMsg("Refund processed successfully.");
      setForm({ salesOrderId: "", refundAmount: "", reason: "", disposition: "RESTOCK" });
      await loadOrders();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to process refund.");
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Returns & Refunds</h1>
        <p className="text-sm text-muted-foreground">Process full or partial refunds linked to completed POS transactions.</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}
      {msg && <div className="p-3 rounded-md bg-emerald-50 text-emerald-700 text-sm border border-emerald-200">{msg}</div>}

      <Card>
        <CardHeader><CardTitle className="text-base">Process Refund</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleRefund} className="flex flex-wrap gap-3 items-center">
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm min-w-[220px]"
              value={form.salesOrderId}
              onChange={(e) => setForm({ ...form, salesOrderId: e.target.value })}
              required
            >
              <option value="">Select Completed Order...</option>
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.order_number} (Rp {Number(o.total_amount).toLocaleString("id-ID")})
                </option>
              ))}
            </select>
            <Input type="number" min={1} placeholder="Refund Amount" className="w-40" value={form.refundAmount} onChange={(e) => setForm({ ...form, refundAmount: e.target.value })} required />
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.disposition}
              onChange={(e) => setForm({ ...form, disposition: e.target.value })}
            >
              <option value="RESTOCK">RESTOCK</option>
              <option value="DAMAGED">DAMAGED</option>
            </select>
            <Input placeholder="Return Reason" className="flex-1 min-w-[180px]" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required />
            <Button type="submit" size="sm" disabled={loading}><RotateCcw className="mr-1 h-4 w-4" />Refund</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
