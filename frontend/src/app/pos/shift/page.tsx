"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertTriangle, XCircle, Play, Square } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosShiftPage() {
  const router = useRouter();
  const [activeShift, setActiveShift] = useState<any>(null);
  const [outlets, setOutlets] = useState<any[]>([]);
  const [terminals, setTerminals] = useState<any[]>([]);
  const [outletId, setOutletId] = useState("");
  const [terminalId, setTerminalId] = useState("");
  const [startingCash, setStartingCash] = useState("0");
  const [endingCash, setEndingCash] = useState("0");
  const [readiness, setReadiness] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadInitial = async () => {
    setLoading(true);
    setError(null);
    try {
      const [shiftRes, outRes] = await Promise.all([
        api.get("/pos/shift"),
        api.get("/pos/outlets"),
      ]);
      const shiftPayload = shiftRes.data?.data || shiftRes.data;
      setActiveShift(shiftPayload?.shift ?? null);
      const outList = outRes.data?.data || outRes.data || [];
      setOutlets(outList);
      if (outList.length > 0 && !outletId) setOutletId(outList[0].id);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load shift state.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitial();
  }, []);

  useEffect(() => {
    if (!outletId) return;
    api
      .get("/pos/terminals", { params: { outletId } })
      .then((res) => {
        const list = res.data?.data || res.data || [];
        setTerminals(list);
        setTerminalId(list.length > 0 ? list[0].id : "");
      })
      .catch(() => setTerminals([]));
  }, [outletId]);

  useEffect(() => {
    if (!outletId || !terminalId || activeShift) {
      setReadiness(null);
      return;
    }
    api
      .get("/pos/shift/readiness", { params: { outletId, terminalId } })
      .then((res) => setReadiness(res.data?.data || res.data))
      .catch((err) => {
        setReadiness(null);
        setError(err?.response?.data?.message || "Readiness check failed.");
      });
  }, [outletId, terminalId, activeShift]);

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.post("/pos/shift/open", {
        outletId,
        terminalId,
        startingCash: Number(startingCash || 0),
      });
      router.push("/pos/new-transaction");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to open shift.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.post("/pos/shift/close", { endingCash: Number(endingCash || 0) });
      await loadInitial();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to close shift.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">POS Shift & Session</h1>
        <p className="text-sm text-muted-foreground">Open or close your cashier session with server-side readiness checks.</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading session...</p>
      ) : activeShift ? (
        <Card>
          <CardHeader><CardTitle className="text-base">Active Open Shift</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>Status: <span className="font-medium text-emerald-600">{activeShift.status}</span></div>
            <div>Started: {new Date(activeShift.start_time).toLocaleString()}</div>
            <div>Opening Cash: Rp {Number(activeShift.starting_cash || 0).toLocaleString("id-ID")}</div>
            <form onSubmit={handleCloseShift} className="flex flex-wrap gap-3 items-center pt-2">
              <Input
                type="number"
                min={0}
                className="w-48"
                placeholder="Closing Cash"
                value={endingCash}
                onChange={(e) => setEndingCash(e.target.value)}
                required
              />
              <Button type="submit" variant="destructive" disabled={submitting}>
                <Square className="mr-2 h-4 w-4" />Close Shift
              </Button>
              <Button type="button" variant="outline" onClick={() => router.push("/pos/new-transaction")}>
                Go to Cashier
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader><CardTitle className="text-base">Open Cashier Session</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {outlets.length === 0 && (
              <div className="p-4 rounded-lg border border-amber-200 bg-amber-50/70 text-amber-900 text-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="font-semibold">Belum ada Outlet POS yang terdaftar</p>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Buat outlet, terminal, dan mapping metode pembayaran terlebih dahulu sebelum membuka shift kasir.
                  </p>
                </div>
                <Button type="button" size="sm" onClick={() => router.push("/pos/onboarding")}>
                  Setup Outlet & Terminal
                </Button>
              </div>
            )}
            <form onSubmit={handleOpenShift} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  value={outletId}
                  onChange={(e) => setOutletId(e.target.value)}
                  required
                >
                  <option value="">Select Outlet...</option>
                  {outlets.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
                </select>
                <select
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  value={terminalId}
                  onChange={(e) => setTerminalId(e.target.value)}
                  required
                >
                  <option value="">Select Terminal...</option>
                  {terminals.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.code})</option>)}
                </select>
              </div>

              <Input
                type="number"
                min={0}
                placeholder="Opening Cash (Rp)"
                value={startingCash}
                onChange={(e) => setStartingCash(e.target.value)}
                required
              />

              {readiness && (
                <div className="p-3 rounded-md border bg-muted/30 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-medium">
                    {readiness.status === "READY" && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                    {readiness.status === "WARNING" && <AlertTriangle className="h-4 w-4 text-amber-600" />}
                    {readiness.status === "BLOCKED" && <XCircle className="h-4 w-4 text-destructive" />}
                    Readiness: {readiness.status}
                  </div>
                  {readiness.checks?.map((c: any) => (
                    <div key={c.code} className="text-xs text-muted-foreground">
                      [{c.severity}] {c.message}
                    </div>
                  ))}
                </div>
              )}

              <Button type="submit" disabled={submitting || !outletId || !terminalId || readiness?.status === "BLOCKED"}>
                <Play className="mr-2 h-4 w-4" />{submitting ? "Opening..." : "Open Shift & Start POS"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
