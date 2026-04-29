"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/api";

interface InvoiceDetail {
  id: string;
  amount: string;
  status: "PENDING" | "PAID";
  qpayInvoiceId: string | null;
  studentId: string;
  createdAt: string;
  updatedAt: string;
  student: { id: string; name: string; classId: string };
}

function formatAmount(raw: string): string {
  const n = Number(raw);
  if (!Number.isFinite(n)) return raw;
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function InvoiceDetailContent({ id }: { id: string }) {
  const { token } = useAuth();
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    api
      .get<{ invoice: InvoiceDetail }>(`/invoices/${id}`, token ?? undefined)
      .then((data) => setInvoice(data.invoice))
      .catch((err) => {
        setNotFound(true);
        toast.error(err instanceof Error ? err.message : "Could not load invoice");
      })
      .finally(() => setIsLoading(false));
  }, [id, token]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
          <Link href="/invoices" className="text-sm text-muted-foreground hover:text-foreground">
            ← Invoices
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : notFound || !invoice ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">Invoice not found</p>
            <Link href="/invoices"><Button variant="outline">Back to invoices</Button></Link>
          </div>
        ) : (
          <Card className="shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-2xl font-bold">Invoice</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-4">
                <div className="flex justify-between border-b border-border/40 pb-3">
                  <dt className="text-sm font-medium text-muted-foreground">Invoice ID</dt>
                  <dd className="text-sm font-mono">{invoice.id}</dd>
                </div>
                <div className="flex justify-between border-b border-border/40 pb-3">
                  <dt className="text-sm font-medium text-muted-foreground">Student</dt>
                  <dd className="text-sm">{invoice.student.name}</dd>
                </div>
                <div className="flex justify-between border-b border-border/40 pb-3">
                  <dt className="text-sm font-medium text-muted-foreground">Amount</dt>
                  <dd className="text-sm font-mono">{formatAmount(invoice.amount)}</dd>
                </div>
                <div className="flex justify-between border-b border-border/40 pb-3">
                  <dt className="text-sm font-medium text-muted-foreground">Status</dt>
                  <dd>
                    <span
                      className={
                        invoice.status === "PAID"
                          ? "rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800"
                          : "rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800"
                      }
                    >
                      {invoice.status === "PAID" ? "Paid" : "Pending"}
                    </span>
                  </dd>
                </div>
                <div className="flex justify-between border-b border-border/40 pb-3">
                  <dt className="text-sm font-medium text-muted-foreground">Created</dt>
                  <dd className="text-sm">{new Date(invoice.createdAt).toLocaleString()}</dd>
                </div>
                <div className="flex justify-between pb-1">
                  <dt className="text-sm font-medium text-muted-foreground">QPay invoice ID</dt>
                  <dd className="text-sm font-mono">{invoice.qpayInvoiceId ?? "—"}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

export default function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <RoleGate allow={["PARENT"]}>
      <InvoiceDetailContent id={id} />
    </RoleGate>
  );
}
