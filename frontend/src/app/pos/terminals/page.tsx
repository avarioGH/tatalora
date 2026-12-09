"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Monitor, Power, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

interface Terminal {
  id: string;
  outlet_id: string;
  code: string;
  name: string;
  terminal_type: string;
  session_policy: string;
  status: boolean;
  outlet?: { id: string; name: string; code: string };
}

interface Outlet {
  id: string;
  name: string;
  code: string;
}

export default function PosTerminalsPage() {
  const [terminals, setTerminals] = useState<Terminal[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [outletFilter, setOutletFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ outlet_id: "", code: "", name: "", terminal_type: "STANDARD", session_policy: "SINGLE_ACTIVE" });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [termRes, outRes] = await Promise.all([
        api.get("/pos/terminals", { params: outletFilter ? { outletId: outletFilter } : {} }),
        api.get("/pos/outlets"),
      ]);
      setTerminals(termRes.data?.data || termRes.data || []);
      setOutlets(outRes.data?.data || outRes.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load terminals.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [outletFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/pos/terminals", form);
      setIsDialogOpen(false);
      setForm({ outlet_id: "", code: "", name: "", terminal_type: "STANDARD", session_policy: "SINGLE_ACTIVE" });
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to create terminal.");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (t: Terminal) => {
    setError(null);
    try {
      await api.patch(`/pos/terminals/${t.id}`, { status: !t.status });
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to update terminal status.");
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">POS Terminals</h1>
          <p className="text-sm text-muted-foreground">Manage logical POS registers and session policies per outlet.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/pos/new-transaction"><Button variant="outline">Open POS<ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
          <Button onClick={() => setIsDialogOpen(true)}><Plus className="mr-2 h-4 w-4" />New Terminal</Button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>
      )}

      <div className="flex gap-3">
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={outletFilter}
          onChange={(e) => setOutletFilter(e.target.value)}
        >
          <option value="">All Outlets</option>
          {outlets.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
        </select>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Terminals ({terminals.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading terminals...</p>
          ) : terminals.length === 0 ? (
            <p className="text-sm text-muted-foreground">No terminals found.</p>
          ) : (
            <div className="divide-y">
              {terminals.map((t) => (
                <div key={t.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Monitor className="h-5 w-5 text-indigo-600 mt-0.5" />
                    <div>
                      <div className="font-medium text-sm">{t.name} <span className="text-xs text-muted-foreground">({t.code})</span></div>
                      <div className="text-xs text-muted-foreground">
                        Outlet: {t.outlet?.name || t.outlet_id} · Type: {t.terminal_type} · Policy: {t.session_policy}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${t.status ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                      {t.status ? "Active" : "Inactive"}
                    </span>
                    <Button variant="outline" size="sm" onClick={() => toggleStatus(t)}>
                      <Power className="mr-1 h-3.5 w-3.5" />{t.status ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create POS Terminal</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <select
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.outlet_id}
              onChange={(e) => setForm({ ...form, outlet_id: e.target.value })}
              required
            >
              <option value="">Select Outlet...</option>
              {outlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <Input placeholder="Terminal Code (e.g. REG-01)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
            <Input placeholder="Terminal Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <select
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.terminal_type}
              onChange={(e) => setForm({ ...form, terminal_type: e.target.value })}
            >
              <option value="STANDARD">STANDARD</option>
              <option value="MOBILE">MOBILE</option>
              <option value="KIOSK">KIOSK</option>
            </select>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Create Terminal"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
