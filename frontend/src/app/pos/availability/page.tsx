"use client";

import React, { useEffect, useState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function PosAvailabilityPage() {
  const [items, setItems] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    day_of_week: 1,
    start_time: "08:00",
    end_time: "17:00",
    availability_type: "PREFERRED",
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [avRes, lvRes] = await Promise.all([
        api.get("/pos/availability"),
        api.get("/pos/leaves"),
      ]);
      setItems(avRes.data?.data || avRes.data || []);
      setLeaves(lvRes.data?.data || lvRes.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load availability.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/pos/availability", form);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to save availability.");
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Employee Availability & Leave</h1>
        <p className="text-sm text-muted-foreground">Manage recurring weekly availability and view leave requests.</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      <Card>
        <CardHeader><CardTitle className="text-base">Add Availability Rule</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="flex flex-wrap gap-3 items-center">
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.day_of_week}
              onChange={(e) => setForm({ ...form, day_of_week: Number(e.target.value) })}
            >
              {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
            </select>
            <Input type="time" className="w-32" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} required />
            <Input type="time" className="w-32" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} required />
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.availability_type}
              onChange={(e) => setForm({ ...form, availability_type: e.target.value })}
            >
              <option value="PREFERRED">PREFERRED</option>
              <option value="UNAVAILABLE">UNAVAILABLE</option>
              <option value="REST_DAY">REST_DAY</option>
            </select>
            <Button type="submit" size="sm"><Plus className="mr-1 h-4 w-4" />Save</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Availability Rules ({items.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No availability rules configured.</p>
          ) : (
            <div className="divide-y">
              {items.map((a) => (
                <div key={a.id} className="py-2 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-indigo-600" />
                    <span className="font-medium">{a.day_of_week !== null ? DAYS[a.day_of_week] : "Date Exception"}</span>
                    <span className="text-xs text-muted-foreground">{a.start_time} - {a.end_time}</span>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded bg-muted">{a.availability_type}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Leave Requests ({leaves.length})</CardTitle></CardHeader>
        <CardContent>
          {leaves.length === 0 ? (
            <p className="text-sm text-muted-foreground">No leave requests found.</p>
          ) : (
            <div className="divide-y">
              {leaves.map((l) => (
                <div key={l.id} className="py-2 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-medium">{l.leave_type}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {new Date(l.start_at).toLocaleDateString()} → {new Date(l.end_at).toLocaleDateString()}
                    </span>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded bg-muted">{l.status}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
