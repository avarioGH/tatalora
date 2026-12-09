"use client";

import React, { useEffect, useState } from "react";
import { Clock, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosShiftTemplatesPage() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    start_time: "08:00",
    end_time: "16:00",
    break_minutes: 60,
    is_overnight: false,
    color: "#4f46e5",
  });

  const loadTemplates = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/pos/shift-templates");
      setTemplates(res.data?.data || res.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load shift templates.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/pos/shift-templates", form);
      setForm({ name: "", start_time: "08:00", end_time: "16:00", break_minutes: 60, is_overnight: false, color: "#4f46e5" });
      await loadTemplates();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to create shift template.");
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Work Shift Templates</h1>
        <p className="text-sm text-muted-foreground">Reusable shift templates for POS workforce scheduling.</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      <Card>
        <CardHeader><CardTitle className="text-base">Create Shift Template</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="flex flex-wrap gap-3 items-center">
            <Input placeholder="Template Name (e.g. Morning)" className="w-44" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <Input type="time" className="w-32" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} required />
            <Input type="time" className="w-32" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} required />
            <Input type="number" min={0} className="w-28" placeholder="Break (m)" value={form.break_minutes} onChange={(e) => setForm({ ...form, break_minutes: Number(e.target.value) })} />
            <label className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" checked={form.is_overnight} onChange={(e) => setForm({ ...form, is_overnight: e.target.checked })} />
              Overnight
            </label>
            <Button type="submit" size="sm"><Plus className="mr-1 h-4 w-4" />Create</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Templates ({templates.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : templates.length === 0 ? (
            <p className="text-sm text-muted-foreground">No shift templates created yet.</p>
          ) : (
            <div className="divide-y">
              {templates.map((t) => (
                <div key={t.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: t.color || "#4f46e5" }} />
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{t.name}</span>
                    <span className="text-xs text-muted-foreground">{t.start_time} - {t.end_time}</span>
                    {t.is_overnight && <span className="text-xs px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">Overnight</span>}
                  </div>
                  <span className="text-xs text-muted-foreground">Break: {t.break_minutes}m</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
