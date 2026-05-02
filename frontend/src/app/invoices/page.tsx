"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/api";
import { InvoiceList, type InvoiceListItem } from "@/components/InvoiceList";

function InvoicesContent() {
  const { token, user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const studentIdFilter = searchParams.get("studentId");
  const statusFilter = searchParams.get("status");

  const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const isSchoolAdmin = user?.role === "SCHOOL_ADMIN";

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

  const setStatusFilter = (s: string | null) => {
    const p = new URLSearchParams();
    if (studentIdFilter) p.set("studentId", studentIdFilter);
    if (s) p.set("status", s);
    const qs = p.toString();
    router.push(qs ? `/invoices?${qs}` : "/invoices");
  };

  const isEmpty = invoices.length === 0 && !studentIdFilter && !statusFilter;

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
          {isSchoolAdmin && (
            <Link href="/invoices/new">
              <Button size="sm">+ New invoice</Button>
            </Link>
          )}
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
        ) : isEmpty ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">No invoices yet</p>
            {isSchoolAdmin ? (
              <>
                <p className="text-sm text-muted-foreground">Create the first one for a student.</p>
                <Link href="/invoices/new"><Button>+ New invoice</Button></Link>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                When your school issues an invoice, it will appear here.
              </p>
            )}
          </div>
        ) : (
          <>
            {isSchoolAdmin && (
              <div className="mb-4 flex items-center gap-2">
                <Button
                  variant={!statusFilter ? "default" : "outline"}
                  size="sm"
                  onClick={() => setStatusFilter(null)}
                >
                  All
                </Button>
                <Button
                  variant={statusFilter === "PENDING" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setStatusFilter("PENDING")}
                >
                  Pending
                </Button>
                <Button
                  variant={statusFilter === "PAID" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setStatusFilter("PAID")}
                >
                  Paid
                </Button>
              </div>
            )}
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
    <RoleGate allow={["PARENT", "SCHOOL_ADMIN"]}>
      <InvoicesContent />
    </RoleGate>
  );
}
