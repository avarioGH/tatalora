"use client";

import React, { useEffect, useState } from "react";
import { PauseCircle, XCircle, Play } from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PosHoldOrderPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/pos/hold-orders");
      setOrders(res.data?.data || res.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load held orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const cancelOrder = async (id: string) => {
    setError(null);
    try {
      await api.patch(`/pos/hold-orders/${id}/cancel`);
      await loadOrders();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to cancel held order.");
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Held Orders</h1>
        <p className="text-sm text-muted-foreground">Resume or cancel held POS carts.</p>
      </div>

      {error && <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20">{error}</div>}

      <Card>
        <CardHeader><CardTitle className="text-base">Held Transactions ({orders.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : orders.length === 0 ? (
            <p className="text-sm text-muted-foreground">No held orders found.</p>
          ) : (
            <div className="divide-y">
              {orders.map((o) => (
                <div key={o.id} className="py-3 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-3">
                    <PauseCircle className="h-4 w-4 text-amber-600" />
                    <div>
                      <div className="font-medium">{o.order_number}</div>
                      <div className="text-xs text-muted-foreground">
                        {o.items?.length ?? 0} items · {new Date(o.order_date).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Link href="/pos/new-transaction">
                      <Button size="sm" variant="outline"><Play className="mr-1 h-3.5 w-3.5" />Resume</Button>
                    </Link>
                    <Button size="sm" variant="destructive" onClick={() => cancelOrder(o.id)}>
                      <XCircle className="mr-1 h-3.5 w-3.5" />Cancel
                    </Button>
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
