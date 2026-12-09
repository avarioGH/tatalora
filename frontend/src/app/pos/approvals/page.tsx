"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, XCircle, Ban } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosApprovalsPage() {
  const [approvals, setApprovals] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadApprovals = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/pos/approvals");
      setApprovals(res.data?.data || res.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load approval requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApprovals();
  }, []);

  const decide = async (id: string, status: "APPROVED" | "REJECTED") => {
    setError(null);
    const decision_notes = notes[id] || "";
    if (status === "REJECTED" && !decision_notes.trim()) {
      setError("Rejection reason is required.");
      return;
    }
    try {
      await api.post(`/pos/approvals/${id}/decide`, { status, decision_notes });
      await loadApprovals();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Approval decision failed.");
    }
  };

  const cancel = async (id: string) => {
    setError(null);
    try {
      await api.patch(`/pos/approvals/${id}/cancel`);
      await loadApprovals();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to cancel request.");
    }
  };

  const filtered = approvals.filter((a) => statusFilter === "ALL" || a.status === statusFilter);

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">POS Approval Center</h1>
        <p className="text-sm text-muted-foreground">Review and execute attendance corrections and operational approvals.</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      <div className="flex gap-2">
        {["ALL", "PENDING", "APPROVED", "REJECTED", "CANCELLED"].map((s) => (
          <Button key={s} size="sm" variant={statusFilter === s ? "default" : "outline"} onClick={() => setStatusFilter(s)}>
            {s}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Requests ({filtered.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">No approval requests found.</p>
          ) : (
            <div className="divide-y">
              {filtered.map((a) => (
                <div key={a.id} className="py-3 space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-medium">{a.request_type}</span>
                      <span className="ml-2 text-xs text-muted-foreground">Target: {a.target_id}</span>
                      <span className="ml-2 text-xs px-2 py-0.5 rounded bg-muted">{a.status}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Reason: {a.reason}</p>
                  {a.status === "PENDING" && (
                    <div className="flex flex-wrap gap-2 items-center pt-1">
                      <Input
                        placeholder="Decision notes (required for reject)"
                        className="h-8 max-w-xs text-xs"
                        value={notes[a.id] || ""}
                        onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })}
                      />
                      <Button size="sm" onClick={() => decide(a.id, "APPROVED")}>
                        <CheckCircle2 className="mr-1 h-3.5 w-3.5" />Approve
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => decide(a.id, "REJECTED")}>
                        <XCircle className="mr-1 h-3.5 w-3.5" />Reject
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => cancel(a.id)}>
                        <Ban className="mr-1 h-3.5 w-3.5" />Cancel
                      </Button>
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
