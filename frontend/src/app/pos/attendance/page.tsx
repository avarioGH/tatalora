"use client";

import React, { useEffect, useState } from "react";
import { LogIn, LogOut, Clock } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosAttendancePage() {
  const [outlets, setOutlets] = useState<any[]>([]);
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get("/pos/outlets").then((res) => {
      const list = res.data?.data || res.data || [];
      setOutlets(list);
      if (list.length > 0) setSelectedOutlet(list[0].id);
    }).catch((err) => setError(err?.response?.data?.message || "Failed to load outlets."));
  }, []);

  const loadAttendance = async (outletId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/pos/attendance", { params: outletId ? { outletId } : {} });
      setRecords(res.data?.data || res.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load attendance.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAttendance(selectedOutlet);
  }, [selectedOutlet]);

  const handleClockIn = async () => {
    if (!selectedOutlet) return;
    setError(null);
    try {
      await api.post("/pos/attendance/clock-in", { outlet_id: selectedOutlet });
      await loadAttendance(selectedOutlet);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Clock-in failed.");
    }
  };

  const handleClockOut = async () => {
    setError(null);
    try {
      await api.post("/pos/attendance/clock-out");
      await loadAttendance(selectedOutlet);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Clock-out failed.");
    }
  };

  const handleStartBreak = async () => {
    setError(null);
    try {
      await api.post("/pos/attendance/break-start");
      await loadAttendance(selectedOutlet);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Start break failed.");
    }
  };

  const handleEndBreak = async () => {
    setError(null);
    try {
      await api.post("/pos/attendance/break-end");
      await loadAttendance(selectedOutlet);
    } catch (err: any) {
      setError(err?.response?.data?.message || "End break failed.");
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">POS Attendance</h1>
          <p className="text-sm text-muted-foreground">Server-authoritative clock-in and clock-out tracking.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={handleClockIn} disabled={!selectedOutlet}><LogIn className="mr-2 h-4 w-4" />Clock In</Button>
          <Button variant="outline" onClick={handleStartBreak}>Start Break</Button>
          <Button variant="outline" onClick={handleEndBreak}>End Break</Button>
          <Button variant="outline" onClick={handleClockOut}><LogOut className="mr-2 h-4 w-4" />Clock Out</Button>
        </div>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      <select
        className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        value={selectedOutlet}
        onChange={(e) => setSelectedOutlet(e.target.value)}
      >
        <option value="">All Outlets</option>
        {outlets.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
      </select>

      <Card>
        <CardHeader><CardTitle className="text-base">Attendance Sessions ({records.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : records.length === 0 ? (
            <p className="text-sm text-muted-foreground">No attendance records found.</p>
          ) : (
            <div className="divide-y">
              {records.map((r) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{r.user_id}</span>
                    <span className="text-xs text-muted-foreground">
                      In: {new Date(r.clock_in_at).toLocaleString()}
                      {r.clock_out_at ? ` · Out: ${new Date(r.clock_out_at).toLocaleString()}` : ""}
                    </span>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${r.status === "CLOCKED_IN" ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                    {r.status}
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
