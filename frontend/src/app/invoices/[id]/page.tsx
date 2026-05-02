"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/api";
import { formatAmount } from "@/lib/format";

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

interface QrData {
  qrImage: string;
  qrText: string;
  qpayInvoiceId: string;
}

function InvoiceDetailContent({ id }: { id: string }) {
  const { token, user } = useAuth();
  const router = useRouter();
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [isMarkingPaid, setIsMarkingPaid] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false);

  // QR state — only relevant when user is PARENT and invoice is PENDING
  const [qrData, setQrData] = useState<QrData | null>(null);
  const [qrLoading, setQrLoading] = useState(true);
  const [qrError, setQrError] = useState<string | null>(null);
  const [qrReloadTick, setQrReloadTick] = useState(0);
  const pollCountRef = useRef(0);

  // Invoice fetch — clears isRefreshingStatus spinner once data arrives
  useEffect(() => {
    api
      .get<{ invoice: InvoiceDetail }>(`/invoices/${id}`, token ?? undefined)
      .then((data) => {
        setInvoice(data.invoice);
        setIsRefreshingStatus(false);
      })
      .catch((err) => {
        setNotFound(true);
        toast.error(err instanceof Error ? err.message : "Could not load invoice");
      })
      .finally(() => setIsLoading(false));
  }, [id, token, reloadTick]);

  // QR fetch — only runs when PARENT is viewing a PENDING invoice
  useEffect(() => {
    if (user?.role !== "PARENT" || invoice?.status !== "PENDING") return;
    api
      .post<QrData>(`/invoices/${id}/qr`, {}, token ?? undefined)
      .then((data) => {
        setQrData(data);
        setQrError(null);
      })
      .catch((err) => {
        setQrData(null);
        setQrError(err instanceof Error ? err.message : "Could not load QR");
      })
      .finally(() => setQrLoading(false));
  }, [id, token, user?.role, invoice?.status, qrReloadTick]);

  // Auto-poll: bump invoice refetch every 5s while Pay Card is visible, capped at 60 polls
  useEffect(() => {
    if (user?.role !== "PARENT" || invoice?.status !== "PENDING" || qrData === null) return;
    pollCountRef.current = 0;
    const interval = setInterval(() => {
      setReloadTick((t) => t + 1);
      pollCountRef.current += 1;
      if (pollCountRef.current >= 60) {
        clearInterval(interval);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [user?.role, invoice?.status, qrData]);

  const handleMarkPaid = async () => {
    setIsMarkingPaid(true);
    try {
      await api.post(`/invoices/${id}/pay`, {}, token ?? undefined);
      toast.success("Invoice marked paid");
      setReloadTick((t) => t + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not mark invoice paid");
    } finally {
      setIsMarkingPaid(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this invoice? This cannot be undone.")) return;
    setIsDeleting(true);
    try {
      await api.delete(`/invoices/${id}`, token ?? undefined);
      toast.success("Invoice deleted");
      router.push("/invoices");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete invoice");
      setIsDeleting(false);
    }
  };

  const handleCopyQrText = () => {
    if (!qrData) return;
    navigator.clipboard
      .writeText(qrData.qrText)
      .then(() => toast.success("Copied"))
      .catch(() => toast.error("Could not copy"));
  };

  const handleRefreshStatus = () => {
    setIsRefreshingStatus(true);
    setReloadTick((t) => t + 1);
  };

  const isSchoolAdmin = user?.role === "SCHOOL_ADMIN";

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
          <>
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

            {isSchoolAdmin && invoice.status === "PENDING" && (
              <Card className="mt-6 shadow-sm">
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg font-semibold">Actions</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-3">
                  <Button onClick={handleMarkPaid} disabled={isMarkingPaid || isDeleting}>
                    {isMarkingPaid ? (
                      <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Marking paid…</>
                    ) : (
                      "Mark as paid"
                    )}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleDelete}
                    disabled={isMarkingPaid || isDeleting}
                  >
                    {isDeleting ? (
                      <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting…</>
                    ) : (
                      "Delete invoice"
                    )}
                  </Button>
                </CardContent>
              </Card>
            )}

            {user?.role === "PARENT" && invoice.status === "PENDING" && (
              <Card className="mt-6 shadow-sm">
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg font-semibold">Pay with QPay</CardTitle>
                </CardHeader>
                <CardContent>
                  {qrLoading ? (
                    <div className="flex flex-col items-center gap-2 py-4">
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                      <p className="text-sm text-muted-foreground">Loading QR...</p>
                    </div>
                  ) : qrError ? (
                    <div className="flex flex-col items-start gap-3">
                      <p className="text-sm text-muted-foreground">{qrError}</p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setQrLoading(true);
                          setQrReloadTick((t) => t + 1);
                        }}
                      >
                        Retry
                      </Button>
                    </div>
                  ) : qrData ? (
                    <div className="flex flex-col items-center gap-4">
                      <img
                        src={qrData.qrImage}
                        alt="QPay QR code"
                        className="h-48 w-48 rounded border border-border/40"
                      />
                      <div className="w-full">
                        <label className="text-xs font-medium text-muted-foreground">QR text</label>
                        <div className="mt-1 flex items-center gap-2">
                          <code className="flex-1 truncate rounded bg-muted px-2 py-1 text-xs font-mono">
                            {qrData.qrText}
                          </code>
                          <Button variant="outline" size="sm" onClick={handleCopyQrText}>
                            Copy
                          </Button>
                        </div>
                      </div>
                      <p className="text-center text-sm text-muted-foreground">
                        Scan the QR code with your QPay app to pay this invoice. After paying, click &quot;Refresh status&quot; below to see the update.
                      </p>
                      <Button
                        onClick={handleRefreshStatus}
                        variant="outline"
                        disabled={isRefreshingStatus}
                      >
                        {isRefreshingStatus ? (
                          <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Checking...</>
                        ) : (
                          "Refresh status"
                        )}
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            )}
          </>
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
    <RoleGate allow={["PARENT", "SCHOOL_ADMIN"]}>
      <InvoiceDetailContent id={id} />
    </RoleGate>
  );
}
