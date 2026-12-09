"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, Store, Power, Monitor, Users } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

interface Outlet {
  id: string;
  code: string;
  name: string;
  address?: string;
  phone?: string;
  timezone: string;
  warehouse_id: string;
  status: boolean;
  _count?: { terminals: number; employees: number };
}

interface Warehouse {
  id: string;
  name: string;
  code?: string;
}

export default function PosOutletsPage() {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ code: "", name: "", warehouse_id: "", address: "", phone: "" });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [outRes, whRes] = await Promise.all([
        api.get("/pos/outlets"),
        api.get("/inventory/warehouses").catch(() => ({ data: [] })),
      ]);
      setOutlets(outRes.data?.data || outRes.data || []);
      setWarehouses(whRes.data?.data || whRes.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load outlets.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/pos/outlets", form);
      setIsDialogOpen(false);
      setForm({ code: "", name: "", warehouse_id: "", address: "", phone: "" });
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to create outlet.");
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (outlet: Outlet) => {
    setError(null);
    try {
      await api.patch(`/pos/outlets/${outlet.id}`, { status: !outlet.status });
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to update outlet status.");
    }
  };

  const filtered = outlets.filter((o) => {
    const matchSearch =
      o.name.toLowerCase().includes(search.toLowerCase()) ||
      o.code.toLowerCase().includes(search.toLowerCase());
    const matchStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" && o.status) ||
      (statusFilter === "INACTIVE" && !o.status);
    return matchSearch && matchStatus;
  });

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">POS Outlets</h1>
          <p className="text-sm text-muted-foreground">Manage store outlets, warehouse bindings, and operational status.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/pos/terminals"><Button variant="outline"><Monitor className="mr-2 h-4 w-4" />Terminals</Button></Link>
          <Link href="/pos/employees"><Button variant="outline"><Users className="mr-2 h-4 w-4" />Employees</Button></Link>
          <Button onClick={() => setIsDialogOpen(true)}><Plus className="mr-2 h-4 w-4" />New Outlet</Button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">
          {error}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name or code..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className="flex gap-2">
          {(["ALL", "ACTIVE", "INACTIVE"] as const).map((s) => (
            <Button key={s} variant={statusFilter === s ? "default" : "outline"} size="sm" onClick={() => setStatusFilter(s)}>
              {s}
            </Button>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Outlets ({filtered.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading outlets...</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">No outlets found.</p>
          ) : (
            <div className="divide-y">
              {filtered.map((o) => (
                <div key={o.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Store className="h-5 w-5 text-indigo-600 mt-0.5" />
                    <div>
                      <div className="font-medium text-sm">{o.name} <span className="text-xs text-muted-foreground">({o.code})</span></div>
                      <div className="text-xs text-muted-foreground">
                        Terminals: {o._count?.terminals ?? 0} · Employees: {o._count?.employees ?? 0} · {o.timezone}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${o.status ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                      {o.status ? "Active" : "Inactive"}
                    </span>
                    <Button variant="outline" size="sm" onClick={() => toggleStatus(o)}>
                      <Power className="mr-1 h-3.5 w-3.5" />{o.status ? "Deactivate" : "Activate"}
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
          <DialogHeader><DialogTitle>Create POS Outlet</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <Input placeholder="Outlet Code (e.g. OUT-01)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
            <Input placeholder="Outlet Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <select
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.warehouse_id}
              onChange={(e) => setForm({ ...form, warehouse_id: e.target.value })}
              required
            >
              <option value="">Select Assigned Warehouse...</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
            <Input placeholder="Address (optional)" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <Input placeholder="Phone (optional)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Create Outlet"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
