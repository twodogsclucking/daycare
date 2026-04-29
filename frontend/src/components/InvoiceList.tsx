"use client";

import Link from "next/link";

export interface InvoiceListItem {
  id: string;
  amount: string;
  status: "PENDING" | "PAID";
  qpayInvoiceId: string | null;
  studentId: string;
  createdAt: string;
  updatedAt: string;
  student: { id: string; name: string; classId: string };
}

const STATUS_LABEL: Record<InvoiceListItem["status"], string> = {
  PENDING: "Pending",
  PAID: "Paid",
};

function formatAmount(raw: string): string {
  const n = Number(raw);
  if (!Number.isFinite(n)) return raw;
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString();
}

export function InvoiceList({ invoices }: { invoices: InvoiceListItem[] }) {
  if (invoices.length === 0) {
    return <p className="text-sm text-muted-foreground">No invoices yet.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {invoices.map((inv) => (
        <li key={inv.id} className="rounded-md border border-border/40">
          <Link
            href={`/invoices/${inv.id}`}
            className="flex items-center justify-between gap-3 p-3 hover:bg-muted/40"
          >
            <div className="flex flex-col">
              <span className="text-sm font-medium">{inv.student.name}</span>
              <span className="text-xs text-muted-foreground">{formatDate(inv.createdAt)}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-mono">{formatAmount(inv.amount)}</span>
              <span
                className={
                  inv.status === "PAID"
                    ? "rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800"
                    : "rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800"
                }
              >
                {STATUS_LABEL[inv.status]}
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
