"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Save, CreditCard, Store } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const SUPPORTED_SETTINGS = [
  { key: "allow_negative_stock", label: "Allow Negative Stock", type: "boolean" },
  { key: "require_open_shift", label: "Require Open Shift for Checkout", type: "boolean" },
  { key: "receipt_paper_size", label: "Receipt Paper Size (58mm / 80mm)", type: "string" },
] as const;

export default function PosSettingsPage() {
  const [outlets, setOutlets] = useState<any[]>([]);
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [effective, setEffective] = useState<Record<string, { value: any; scope: string }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const loadSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const [setRes, outRes] = await Promise.all([
        api.get("/pos/settings", { params: selectedOutlet ? { outletId: selectedOutlet } : {} }),
        api.get("/pos/outlets"),
      ]);
      setEffective(setRes.data?.data || setRes.data || {});
      setOutlets(outRes.data?.data || outRes.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load POS settings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, [selectedOutlet]);

  const saveSetting = async (key: string, value: unknown) => {
    setError(null);
    setSavedMsg(null);
    try {
      await api.post("/pos/settings", {
        outlet_id: selectedOutlet || undefined,
        key,
        value,
      });
      setSavedMsg(`Saved "${key}" successfully.`);
      await loadSettings();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to save setting.");
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">POS Settings</h1>
          <p className="text-sm text-muted-foreground">Hierarchical configuration: Organization → Outlet → Terminal.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/pos/outlets"><Button variant="outline"><Store className="mr-2 h-4 w-4" />Outlets</Button></Link>
          <Link href="/pos/payment-config"><Button variant="outline"><CreditCard className="mr-2 h-4 w-4" />Payments</Button></Link>
        </div>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}
      {savedMsg && <div className="p-3 rounded-md bg-emerald-50 text-emerald-700 text-sm border border-emerald-200">{savedMsg}</div>}

      <div className="flex gap-3">
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={selectedOutlet}
          onChange={(e) => setSelectedOutlet(e.target.value)}
        >
          <option value="">Organization Scope</option>
          {outlets.map((o) => <option key={o.id} value={o.id}>Outlet: {o.name}</option>)}
        </select>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Effective Settings</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading settings...</p>
          ) : (
            <div className="divide-y">
              {SUPPORTED_SETTINGS.map((s) => {
                const current = effective[s.key];
                return (
                  <div key={s.key} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="font-medium text-sm">{s.label}</div>
                      <div className="text-xs text-muted-foreground">
                        Key: <code>{s.key}</code> · Source: {current?.scope || "DEFAULT"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {s.type === "boolean" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => saveSetting(s.key, !(current?.value === true))}
                        >
                          <Save className="mr-1 h-3.5 w-3.5" />
                          {current?.value === true ? "Enabled (Toggle Off)" : "Disabled (Toggle On)"}
                        </Button>
                      ) : (
                        <select
                          className="h-8 rounded-md border border-input bg-background px-2 text-sm"
                          value={String(current?.value || "80mm")}
                          onChange={(e) => saveSetting(s.key, e.target.value)}
                        >
                          <option value="58mm">58mm</option>
                          <option value="80mm">80mm</option>
                        </select>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
