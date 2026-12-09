"use client";

import React, { useEffect, useState } from "react";
import { Users, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosEmployeesPage() {
  const [outlets, setOutlets] = useState<any[]>([]);
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [employees, setEmployees] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ user_id: "", role_name: "CASHIER", is_pic: false });

  useEffect(() => {
    Promise.all([
      api.get("/pos/outlets"),
      api.get("/users").catch(() => ({ data: [] })),
    ])
      .then(([outRes, usrRes]) => {
        const outList = outRes.data?.data || outRes.data || [];
        setOutlets(outList);
        if (outList.length > 0) setSelectedOutlet(outList[0].id);
        setUsers(usrRes.data?.data || usrRes.data || []);
      })
      .catch((err) => setError(err?.response?.data?.message || "Failed to load outlets."));
  }, []);

  const loadEmployees = async (outletId: string) => {
    if (!outletId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/pos/outlets/${outletId}/employees`);
      setEmployees(res.data?.data || res.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load outlet employees.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees(selectedOutlet);
  }, [selectedOutlet]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOutlet || !form.user_id) return;
    setError(null);
    try {
      await api.post(`/pos/outlets/${selectedOutlet}/employees`, form);
      setForm({ user_id: "", role_name: "CASHIER", is_pic: false });
      await loadEmployees(selectedOutlet);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to assign employee.");
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">POS Employee Access</h1>
        <p className="text-sm text-muted-foreground">Assign existing ERP users to POS outlets and roles.</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      <div className="flex items-center gap-3">
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={selectedOutlet}
          onChange={(e) => setSelectedOutlet(e.target.value)}
        >
          <option value="">Select Outlet...</option>
          {outlets.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
        </select>
      </div>

      {selectedOutlet && (
        <Card>
          <CardHeader><CardTitle className="text-base">Assign Employee to Outlet</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleAssign} className="flex flex-wrap gap-3 items-center">
              <select
                className="h-9 rounded-md border border-input bg-background px-3 text-sm min-w-[220px]"
                value={form.user_id}
                onChange={(e) => setForm({ ...form, user_id: e.target.value })}
                required
              >
                <option value="">Select ERP User...</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.name || u.email}</option>)}
              </select>
              <select
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={form.role_name}
                onChange={(e) => setForm({ ...form, role_name: e.target.value })}
              >
                <option value="CASHIER">CASHIER</option>
                <option value="SUPERVISOR">SUPERVISOR</option>
                <option value="MANAGER">MANAGER</option>
                <option value="SALESPERSON">SALESPERSON</option>
              </select>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.is_pic} onChange={(e) => setForm({ ...form, is_pic: e.target.checked })} />
                PIC Eligible
              </label>
              <Button type="submit" size="sm"><Plus className="mr-1 h-4 w-4" />Assign</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">Assigned Employees ({employees.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : employees.length === 0 ? (
            <p className="text-sm text-muted-foreground">No employees assigned to this outlet.</p>
          ) : (
            <div className="divide-y">
              {employees.map((emp) => (
                <div key={emp.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{emp.user_id}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-muted">{emp.role_name}</span>
                    {emp.is_pic && <span className="text-xs px-2 py-0.5 rounded bg-indigo-100 text-indigo-700">PIC</span>}
                  </div>
                  <span className="text-xs text-muted-foreground">{emp.status ? "Active" : "Suspended"}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
