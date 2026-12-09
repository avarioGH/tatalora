"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosOnboardingPage() {
  const [status, setStatus] = useState({
    hasOutlet: false,
    hasTerminal: false,
    hasPaymentMapping: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.get("/pos/outlets"),
      api.get("/pos/terminals"),
      api.get("/pos/payment-mappings"),
    ])
      .then(([outRes, termRes, mapRes]) => {
        const outlets = outRes.data?.data || outRes.data || [];
        const terminals = termRes.data?.data || termRes.data || [];
        const mappings = mapRes.data?.data || mapRes.data || [];
        setStatus({
          hasOutlet: outlets.length > 0,
          hasTerminal: terminals.length > 0,
          hasPaymentMapping: mappings.length > 0,
        });
      })
      .catch((err) => setError(err?.response?.data?.message || "Failed to check onboarding readiness."))
      .finally(() => setLoading(false));
  }, []);

  const steps = [
    { title: "1. Create Outlet & Assign Warehouse", done: status.hasOutlet, href: "/pos/outlets" },
    { title: "2. Create POS Terminal", done: status.hasTerminal, href: "/pos/terminals" },
    { title: "3. Assign Employee Access", done: status.hasOutlet, href: "/pos/employees" },
    { title: "4. Configure Payment Accounts", done: status.hasPaymentMapping, href: "/pos/payment-config" },
    { title: "5. Review POS Settings", done: true, href: "/pos/settings" },
  ];

  const allReady = status.hasOutlet && status.hasTerminal && status.hasPaymentMapping;

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">POS Setup & Onboarding</h1>
        <p className="text-sm text-muted-foreground">Complete these steps to prepare your POS for live operations.</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      <Card>
        <CardHeader><CardTitle className="text-base">Readiness Checklist</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <p className="text-sm text-muted-foreground">Checking configuration...</p>
          ) : (
            steps.map((s) => (
              <div key={s.title} className="flex items-center justify-between py-2 border-b last:border-0">
                <div className="flex items-center gap-3">
                  {s.done ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <Circle className="h-5 w-5 text-muted-foreground" />}
                  <span className="text-sm font-medium">{s.title}</span>
                </div>
                <Link href={s.href}>
                  <Button variant="outline" size="sm">Configure <ArrowRight className="ml-1 h-3.5 w-3.5" /></Button>
                </Link>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Link href="/pos/new-transaction">
          <Button disabled={!allReady}>Open POS Terminal <ArrowRight className="ml-2 h-4 w-4" /></Button>
        </Link>
      </div>
    </div>
  );
}
