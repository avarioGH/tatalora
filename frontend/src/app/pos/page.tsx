"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Store, Monitor, Clock, ShoppingCart, Settings, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface PosOverviewData {
  activeOutlets: number;
  activeTerminals: number;
  openShifts: number;
  todaySalesCount: number;
  todaySalesTotal: number;
  recentTransactions: Array<{
    id: string;
    order_number: string;
    total_amount: number;
    payment_method: string;
    order_date: string;
  }>;
}

export default function PosOverviewPage() {
  const [data, setData] = useState<PosOverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/pos/overview")
      .then((res) => setData(res.data?.data || res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">POS Overview</h1>
          <p className="text-sm text-muted-foreground">
            Operational status across outlets, terminals, and active cashier shifts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/pos/new-transaction">
            <Button>
              Open POS Terminal
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
          <Link href="/pos/settings">
            <Button variant="outline">
              <Settings className="mr-2 h-4 w-4" />
              Settings
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Outlets</CardTitle>
            <Store className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{loading ? "—" : data?.activeOutlets ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Terminals</CardTitle>
            <Monitor className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{loading ? "—" : data?.activeTerminals ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Open Shifts</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{loading ? "—" : data?.openShifts ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Today&apos;s Sales</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading ? "—" : `Rp ${Math.round(data?.todaySalesTotal ?? 0).toLocaleString("id-ID")}`}
            </div>
            <p className="text-xs text-muted-foreground">
              {loading ? "" : `${data?.todaySalesCount ?? 0} transactions`}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent POS Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : !data?.recentTransactions?.length ? (
            <p className="text-sm text-muted-foreground">No POS transactions recorded yet.</p>
          ) : (
            <div className="divide-y">
              {data.recentTransactions.map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-medium">{tx.order_number}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{tx.payment_method}</span>
                  </div>
                  <div className="font-medium">
                    Rp {Math.round(tx.total_amount).toLocaleString("id-ID")}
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
