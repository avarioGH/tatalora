"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Plus, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosWorkSchedulePage() {
  const [outlets, setOutlets] = useState<any[]>([]);
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [schedules, setSchedules] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    user_id: "",
    shift_date: new Date().toISOString().slice(0, 10),
    start_at: new Date().toISOString().slice(0, 16),
    end_at: new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 16),
  });

  useEffect(() => {
    api.get("/pos/outlets").then((res) => {
      const list = res.data?.data || res.data || [];
      setOutlets(list);
      if (list.length > 0) setSelectedOutlet(list[0].id);
    }).catch((err) => setError(err?.response?.data?.message || "Failed to load outlets."));
  }, []);

  const loadData = async (outletId: string) => {
    if (!outletId) return;
    setLoading(true);
    setError(null);
    try {
      const [schedRes, empRes] = await Promise.all([
        api.get("/pos/schedules", { params: { outletId } }),
        api.get(`/pos/outlets/${outletId}/employees`),
      ]);
      setSchedules(schedRes.data?.data || schedRes.data || []);
      setEmployees(empRes.data?.data || empRes.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load schedules.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(selectedOutlet);
  }, [selectedOutlet]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/pos/schedules", {
        outlet_id: selectedOutlet,
        user_id: form.user_id,
        shift_date: new Date(form.shift_date).toISOString(),
        start_at: new Date(form.start_at).toISOString(),
        end_at: new Date(form.end_at).toISOString(),
      });
      await loadData(selectedOutlet);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to create schedule.");
    }
  };

  const handlePublish = async (id: string) => {
    setError(null);
    try {
      await api.post(`/pos/schedules/${id}/publish`);
      await loadData(selectedOutlet);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to publish schedule.");
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Work Schedule</h1>
        <p className="text-sm text-muted-foreground">Schedule outlet employees with overlap detection and draft/publish workflow.</p>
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
            <CardHeader><CardTitle className="text-base">Add Shift Schedule</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="flex flex-wrap gap-3 items-center">
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm min-w-[200px]"
                  value={form.user_id}
                  onChange={(e) => setForm({ ...form, user_id: e.target.value })}
                  required
                >
                  <option value="">Select Employee...</option>
                  {employees.map((emp) => <option key={emp.user_id} value={emp.user_id}>{emp.user_id}</option>)}
                </select>
                <Input type="date" className="w-40" value={form.shift_date} onChange={(e) => setForm({ ...form, shift_date: e.target.value })} required />
                <Input type="datetime-local" className="w-auto" value={form.start_at} onChange={(e) => setForm({ ...form, start_at: e.target.value })} required />
                <Input type="datetime-local" className="w-auto" value={form.end_at} onChange={(e) => setForm({ ...form, end_at: e.target.value })} required />
                <Button type="submit" size="sm"><Plus className="mr-1 h-4 w-4" />Add Shift</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Schedules ({schedules.length})</CardTitle></CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-sm text-muted-foreground">Loading...</p>
              ) : schedules.length === 0 ? (
                <p className="text-sm text-muted-foreground">No schedules found.</p>
              ) : (
                <div className="divide-y">
                  {schedules.map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-indigo-600" />
                        <span className="font-medium">{s.user_id}</span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(s.start_at).toLocaleString()} → {new Date(s.end_at).toLocaleString()}
                        </span>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${s.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                          {s.status}
                        </span>
                      </div>
                      {s.status === "DRAFT" && (
                        <Button variant="outline" size="sm" onClick={() => handlePublish(s.id)}>
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />Publish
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
