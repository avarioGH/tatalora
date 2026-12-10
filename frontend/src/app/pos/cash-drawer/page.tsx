"use client";

import React, { useEffect, useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosCashDrawerPage() {
  const [movements, setMovements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ movement_type: "CASH_IN", amount: "", reason: "" });

  const loadMovements = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/pos/cash-drawer");
      setMovements(res.data?.data || res.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load cash movements.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMovements();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/pos/cash-drawer", {
        movement_type: form.movement_type,
        amount: Number(form.amount),
        reason: form.reason,
      });
      setForm({ movement_type: "CASH_IN", amount: "", reason: "" });
      await loadMovements();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to record cash movement.");
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Cash Drawer Ledger</h1>
        <p className="text-sm text-muted-foreground">Record authorized Cash-In, Cash-Out, and Safe Drops for your open shift.</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      <Card>
        <CardHeader><CardTitle className="text-base">Record Cash Movement</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-wrap gap-3 items-center">
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.movement_type}
              onChange={(e) => setForm({ ...form, movement_type: e.target.value })}
            >
              <option value="CASH_IN">CASH_IN</option>
              <option value="CASH_OUT">CASH_OUT</option>
              <option value="SAFE_DROP">SAFE_DROP</option>
            </select>
            <Input type="number" min={1} placeholder="Amount (Rp)" className="w-40" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            <Input placeholder="Reason" className="flex-1 min-w-[200px]" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required />
            <Button type="submit" size="sm"><Plus className="mr-1 h-4 w-4" />Record</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Movements ({movements.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : movements.length === 0 ? (
            <p className="text-sm text-muted-foreground">No cash movements recorded.</p>
          ) : (
            <div className="divide-y">
              {movements.map((m) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    {m.movement_type === "CASH_IN" ? (
                      <ArrowDownCircle className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <ArrowUpCircle className="h-4 w-4 text-amber-600" />
                    )}
                    <span className="font-medium">{m.movement_type}</span>
                    <span className="text-xs text-muted-foreground">{m.reason}</span>
                  </div>
                  <span className="font-medium">Rp {Number(m.amount).toLocaleString("id-ID")}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
