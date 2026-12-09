"use client";

import React, { useEffect, useState } from "react";
import { CreditCard, Save } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const PAYMENT_METHODS = ["CASH", "QRIS", "EWALLET", "DEBIT", "CREDIT", "BANK_TRANSFER"] as const;

export default function PosPaymentConfigPage() {
  const [outlets, setOutlets] = useState<any[]>([]);
  const [selectedOutlet, setSelectedOutlet] = useState<string>("");
  const [mappings, setMappings] = useState<any[]>([]);
  const [cashAccounts, setCashAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ payment_method: "CASH", cash_account_id: "", display_name: "", is_enabled: true });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [mapRes, outRes, accRes] = await Promise.all([
        api.get("/pos/payment-mappings", { params: selectedOutlet ? { outletId: selectedOutlet } : {} }),
        api.get("/pos/outlets"),
        api.get("/finance/cash-accounts").catch(() => ({ data: [] })),
      ]);
      setMappings(mapRes.data?.data || mapRes.data || []);
      setOutlets(outRes.data?.data || outRes.data || []);
      setCashAccounts(accRes.data?.data || accRes.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load payment configuration.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedOutlet]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/pos/payment-mappings", {
        ...form,
        outlet_id: selectedOutlet || undefined,
      });
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to save payment mapping.");
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Payment Configuration</h1>
        <p className="text-sm text-muted-foreground">Map POS payment methods to explicit active CashAccounts.</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      <div className="flex gap-3">
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={selectedOutlet}
          onChange={(e) => setSelectedOutlet(e.target.value)}
        >
          <option value="">Organization Default</option>
          {outlets.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
        </select>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Configure Payment Mapping</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="flex flex-wrap gap-3 items-center">
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.payment_method}
              onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
            >
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm min-w-[220px]"
              value={form.cash_account_id}
              onChange={(e) => setForm({ ...form, cash_account_id: e.target.value })}
              required
            >
              <option value="">Select CashAccount...</option>
              {cashAccounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.account_type})</option>)}
            </select>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.is_enabled} onChange={(e) => setForm({ ...form, is_enabled: e.target.checked })} />
              Enabled
            </label>
            <Button type="submit" size="sm"><Save className="mr-1 h-4 w-4" />Save Mapping</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Configured Mappings ({mappings.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : mappings.length === 0 ? (
            <p className="text-sm text-muted-foreground">No explicit payment mappings configured yet.</p>
          ) : (
            <div className="divide-y">
              {mappings.map((m) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-indigo-600" />
                    <span className="font-medium">{m.payment_method}</span>
                    <span className="text-xs text-muted-foreground">→ Account: {m.cash_account_id}</span>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${m.is_enabled ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                    {m.is_enabled ? "Enabled" : "Disabled"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
