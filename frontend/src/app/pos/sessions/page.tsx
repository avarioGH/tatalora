"use client";

import React, { useEffect, useState } from "react";
import { Clock, Monitor } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosSessionsPage() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<"OPEN" | "CLOSED" | "">("OPEN");
  const [selected, setSelected] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/pos/sessions", {
        params: statusFilter ? { status: statusFilter } : {},
      });
      const payload = res.data?.data || res.data;
      setSessions(payload?.items || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load POS sessions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, [statusFilter]);

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">POS Sessions</h1>
        <p className="text-sm text-muted-foreground">Monitor active and closed cashier sessions across outlets.</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      <div className="flex gap-2">
        {(["OPEN", "CLOSED", ""] as const).map((s) => (
          <Button key={s || "ALL"} size="sm" variant={statusFilter === s ? "default" : "outline"} onClick={() => setStatusFilter(s)}>
            {s || "ALL"}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Sessions ({sessions.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sessions found.</p>
          ) : (
            <div className="divide-y">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="py-3 flex items-center justify-between text-sm cursor-pointer hover:bg-muted/30 px-2 rounded"
                  onClick={() => {
                    setSelected(s);
                    setSummary(null);
                    api.get(`/pos/sessions/${s.id}/summary`).then((r) => setSummary(r.data?.data || r.data)).catch(() => setSummary(null));
                  }}
                >
                  <div className="flex items-center gap-3">
                    <Monitor className="h-4 w-4 text-indigo-600" />
                    <div>
                      <div className="font-medium">
                        {s.outlet?.name || "Legacy Outlet"} · {s.terminal?.name || "Legacy Terminal"}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(s.start_time).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${s.status === "OPEN" ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                    {s.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {selected && (
        <Card>
          <CardHeader><CardTitle className="text-base">Session Details</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1">
            <div>ID: <code>{selected.id}</code></div>
            <div>Status: {selected.status}</div>
            <div>Opening Cash: Rp {Number(selected.starting_cash || 0).toLocaleString("id-ID")}</div>
            {selected.ending_cash !== null && selected.ending_cash !== undefined && (
              <div>Closing Cash: Rp {Number(selected.ending_cash).toLocaleString("id-ID")}</div>
            )}
            {summary && (
              <div className="pt-2 border-t space-y-1">
                <div>Completed Transactions: {summary.completedTransactionCount}</div>
                <div>Gross Sales: Rp {Number(summary.grossSales || 0).toLocaleString("id-ID")}</div>
                <div>Summary Completeness: {summary.completeness}</div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
