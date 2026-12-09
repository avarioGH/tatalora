"use client";

import React, { useEffect, useState } from "react";
import { ArrowRightLeft, CheckCircle2, XCircle, Ban } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosHandoversPage() {
  const [handovers, setHandovers] = useState<any[]>([]);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHandovers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/pos/handovers");
      setHandovers(res.data?.data || res.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load handovers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHandovers();
  }, []);

  const respond = async (id: string, decision: "ACCEPT" | "REJECT") => {
    setError(null);
    try {
      await api.post(`/pos/handovers/${id}/respond`, { decision });
      await loadHandovers();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to respond to handover.");
    }
  };

  const cancel = async (id: string) => {
    setError(null);
    try {
      await api.patch(`/pos/handovers/${id}/cancel`);
      await loadHandovers();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to cancel handover.");
    }
  };

  const resolveAbandoned = async (id: string) => {
    setError(null);
    try {
      await api.post(`/pos/handovers/${id}/resolve`, {
        resolution: "CANCELLED",
        notes: "Resolved by supervisor",
      });
      await loadHandovers();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to resolve abandoned handover.");
    }
  };

  const filtered = handovers.filter((h) => typeFilter === "ALL" || h.handover_type === typeFilter);

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Handover Center</h1>
        <p className="text-sm text-muted-foreground">Manage PIC and Cashier operational handovers.</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      <div className="flex gap-2">
        {["ALL", "PIC", "CASHIER"].map((t) => (
          <Button key={t} size="sm" variant={typeFilter === t ? "default" : "outline"} onClick={() => setTypeFilter(t)}>
            {t}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Handovers ({filtered.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">No handover requests found.</p>
          ) : (
            <div className="divide-y">
              {filtered.map((h) => (
                <div key={h.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <ArrowRightLeft className="h-4 w-4 text-indigo-600" />
                    <span className="font-medium">{h.handover_type}</span>
                    <span className="text-xs text-muted-foreground">{h.from_user_id} → {h.to_user_id}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-muted">{h.status}</span>
                    {h.outgoing_shift_id && (
                      <span className="text-xs text-muted-foreground">Out: {h.outgoing_shift_id.slice(0, 8)}</span>
                    )}
                    {h.incoming_shift_id && (
                      <span className="text-xs text-muted-foreground">In: {h.incoming_shift_id.slice(0, 8)}</span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {h.status === "PENDING_ACCEPTANCE" && (
                      <>
                        <Button size="sm" onClick={() => respond(h.id, "ACCEPT")}><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Accept</Button>
                        <Button size="sm" variant="destructive" onClick={() => respond(h.id, "REJECT")}><XCircle className="mr-1 h-3.5 w-3.5" />Reject</Button>
                      </>
                    )}
                    {["PENDING_ACCEPTANCE", "PENDING_APPROVAL"].includes(h.status) && (
                      <Button size="sm" variant="outline" onClick={() => cancel(h.id)}><Ban className="mr-1 h-3.5 w-3.5" />Cancel</Button>
                    )}
                    {["AWAITING_OUTGOING_CLOSURE", "AWAITING_INCOMING_OPENING"].includes(h.status) && (
                      <Button size="sm" variant="outline" onClick={() => resolveAbandoned(h.id)}>
                        <Ban className="mr-1 h-3.5 w-3.5" />Resolve Abandoned
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
