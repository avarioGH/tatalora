"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, Plus, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosPicPage() {
  const [outlets, setOutlets] = useState<any[]>([]);
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [activePic, setActivePic] = useState<any>(null);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    user_id: "",
    assignment_scope: "OUTLET",
    assignment_type: "PRIMARY",
    effective_start: new Date().toISOString().slice(0, 16),
  });

  useEffect(() => {
    api.get("/pos/outlets").then((res) => {
      const list = res.data?.data || res.data || [];
      setOutlets(list);
      if (list.length > 0) setSelectedOutlet(list[0].id);
    }).catch((err) => setError(err?.response?.data?.message || "Failed to load outlets."));
  }, []);

  const loadPicData = async (outletId: string) => {
    if (!outletId) return;
    setLoading(true);
    setError(null);
    try {
      const [activeRes, listRes, empRes] = await Promise.all([
        api.get("/pos/pic/active", { params: { outletId } }),
        api.get("/pos/pic", { params: { outletId } }),
        api.get(`/pos/outlets/${outletId}/employees`),
      ]);
      setActivePic(activeRes.data?.data || activeRes.data);
      setAssignments(listRes.data?.data || listRes.data || []);
      setEmployees(empRes.data?.data || empRes.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load PIC data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPicData(selectedOutlet);
  }, [selectedOutlet]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/pos/pic", {
        ...form,
        outlet_id: selectedOutlet,
        effective_start: new Date(form.effective_start).toISOString(),
      });
      await loadPicData(selectedOutlet);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to assign PIC.");
    }
  };

  const handleCancel = async (id: string) => {
    setError(null);
    try {
      await api.patch(`/pos/pic/${id}/cancel`);
      await loadPicData(selectedOutlet);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to cancel PIC assignment.");
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">PIC Management</h1>
        <p className="text-sm text-muted-foreground">Person in Charge assignments (TEMPORARY &gt; ACTING &gt; PRIMARY &gt; BACKUP).</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      <select
        className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        value={selectedOutlet}
        onChange={(e) => setSelectedOutlet(e.target.value)}
      >
        <option value="">Select Outlet...</option>
        {outlets.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
      </select>

      {selectedOutlet && (
        <>
          <Card>
            <CardHeader><CardTitle className="text-base">Current Active PIC</CardTitle></CardHeader>
            <CardContent className="text-sm">
              {activePic?.status === "PIC_ASSIGNED" ? (
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span className="font-medium">{activePic.pic.user_id}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-indigo-100 text-indigo-700">{activePic.pic.assignment_type}</span>
                </div>
              ) : (
                <span className="text-muted-foreground">No active PIC assigned.</span>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Assign PIC</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleAssign} className="flex flex-wrap gap-3 items-center">
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm min-w-[200px]"
                  value={form.user_id}
                  onChange={(e) => setForm({ ...form, user_id: e.target.value })}
                  required
                >
                  <option value="">Select Outlet Employee...</option>
                  {employees.map((emp) => <option key={emp.user_id} value={emp.user_id}>{emp.user_id} ({emp.role_name})</option>)}
                </select>
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  value={form.assignment_type}
                  onChange={(e) => setForm({ ...form, assignment_type: e.target.value })}
                >
                  <option value="PRIMARY">PRIMARY</option>
                  <option value="BACKUP">BACKUP</option>
                  <option value="ACTING">ACTING</option>
                  <option value="TEMPORARY">TEMPORARY</option>
                </select>
                <Input
                  type="datetime-local"
                  className="w-auto"
                  value={form.effective_start}
                  onChange={(e) => setForm({ ...form, effective_start: e.target.value })}
                  required
                />
                <Button type="submit" size="sm"><Plus className="mr-1 h-4 w-4" />Assign PIC</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Assignment History ({assignments.length})</CardTitle></CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-sm text-muted-foreground">Loading...</p>
              ) : assignments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No PIC assignments found.</p>
              ) : (
                <div className="divide-y">
                  {assignments.map((a) => (
                    <div key={a.id} className="py-2.5 flex items-center justify-between text-sm">
                      <div>
                        <span className="font-medium">{a.user_id}</span>
                        <span className="ml-2 text-xs px-2 py-0.5 rounded bg-muted">{a.assignment_type}</span>
                        <span className="ml-2 text-xs text-muted-foreground">{a.status}</span>
                      </div>
                      {a.status === "ACTIVE" && (
                        <Button variant="outline" size="sm" onClick={() => handleCancel(a.id)}>
                          <XCircle className="mr-1 h-3.5 w-3.5" />Cancel
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
