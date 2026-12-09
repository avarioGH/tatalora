"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeftRight, CheckCircle2, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosShiftSwapsPage() {
  const [swaps, setSwaps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSwaps = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/pos/shift-swaps");
      setSwaps(res.data?.data || res.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load shift swaps.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSwaps();
  }, []);

  const respond = async (id: string, decision: "ACCEPT" | "REJECT") => {
    setError(null);
    try {
      await api.post(`/pos/shift-swaps/${id}/respond`, { decision });
      await loadSwaps();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to respond to shift swap.");
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Shift Swap Requests</h1>
        <p className="text-sm text-muted-foreground">Manage shift exchange and coverage requests.</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      <Card>
        <CardHeader><CardTitle className="text-base">Swap Requests ({swaps.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : swaps.length === 0 ? (
            <p className="text-sm text-muted-foreground">No shift swap requests found.</p>
          ) : (
            <div className="divide-y">
              {swaps.map((s) => (
                <div key={s.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <ArrowLeftRight className="h-4 w-4 text-indigo-600" />
                    <span className="font-medium">{s.swap_type}</span>
                    <span className="text-xs text-muted-foreground">Reason: {s.reason}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-muted">{s.status}</span>
                  </div>
                  {s.status === "PENDING_ACCEPTANCE" && (
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => respond(s.id, "ACCEPT")}><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Accept</Button>
                      <Button size="sm" variant="destructive" onClick={() => respond(s.id, "REJECT")}><XCircle className="mr-1 h-3.5 w-3.5" />Reject</Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
