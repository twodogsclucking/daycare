"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/api";
import { InvoiceList, type InvoiceListItem } from "@/components/InvoiceList";

function InvoicesContent() {
  const { token } = useAuth();
  const searchParams = useSearchParams();
  const studentIdFilter = searchParams.get("studentId");
  const statusFilter = searchParams.get("status");

  const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams();
    if (studentIdFilter) params.set("studentId", studentIdFilter);
    if (statusFilter === "PENDING" || statusFilter === "PAID") params.set("status", statusFilter);
    const qs = params.toString();
    const path = qs ? `/invoices?${qs}` : "/invoices";
    api
      .get<{ invoices: InvoiceListItem[] }>(path, token ?? undefined)
      .then((data) => setInvoices(data.invoices))
      .catch((err) => {
        setError(true);
        toast.error(err instanceof Error ? err.message : "Could not load invoices");
      })
      .finally(() => setIsLoading(false));
  }, [token, studentIdFilter, statusFilter, reloadTick]);

  const handleRetry = () => {
    setIsLoading(true);
    setError(false);
    setReloadTick((t) => t + 1);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
              ← Dashboard
            </Link>
            <h1 className="text-xl font-semibold tracking-tight">Invoices</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-muted-foreground">Could not load invoices</p>
            <Button variant="outline" onClick={handleRetry}>Retry</Button>
          </div>
        ) : invoices.length === 0 && !studentIdFilter ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">No invoices yet</p>
            <p className="text-sm text-muted-foreground">When your school issues an invoice, it will appear here.</p>
          </div>
        ) : (
          <>
            {studentIdFilter && (
              <div className="mb-4 flex items-center gap-2 text-xs">
                <span className="rounded-full bg-muted px-2 py-0.5">Filtered by student</span>
                <Link href="/invoices" className="text-primary hover:underline">Clear filter</Link>
              </div>
            )}
            <InvoiceList invoices={invoices} />
          </>
        )}
      </main>
    </div>
  );
}

export default function InvoicesPage() {
  return (
    <RoleGate allow={["PARENT"]}>
      <InvoicesContent />
    </RoleGate>
  );
}
