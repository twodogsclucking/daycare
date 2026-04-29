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

interface School {
  id: string;
  name: string;
  superAdminId: string;
  qpayConfig: unknown;
  createdAt: string;
  updatedAt: string;
  superAdmin: { id: string; email: string };
}

function SchoolDetailContent({ id }: { id: string }) {
  const { token } = useAuth();
  const [school, setSchool] = useState<School | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    api
      .get<{ school: School }>(`/schools/${id}`, token ?? undefined)
      .then((data) => setSchool(data.school))
      .catch((err) => {
        setNotFound(true);
        toast.error(err instanceof Error ? err.message : "Could not load school");
      })
      .finally(() => setIsLoading(false));
  }, [id, token]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
          <Link href="/schools" className="text-sm text-muted-foreground hover:text-foreground">
            ← Schools
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : notFound || !school ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">School not found</p>
            <Link href="/schools"><Button variant="outline">Back to schools</Button></Link>
          </div>
        ) : (
          <Card className="shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-2xl font-bold">{school.name}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-4">
                <div className="flex justify-between border-b border-border/40 pb-3">
                  <dt className="text-sm font-medium text-muted-foreground">School ID</dt>
                  <dd className="text-sm font-mono">{school.id}</dd>
                </div>
                <div className="flex justify-between border-b border-border/40 pb-3">
                  <dt className="text-sm font-medium text-muted-foreground">Admin email</dt>
                  <dd className="text-sm">{school.superAdmin.email}</dd>
                </div>
                <div className="flex justify-between border-b border-border/40 pb-3">
                  <dt className="text-sm font-medium text-muted-foreground">Created</dt>
                  <dd className="text-sm">{new Date(school.createdAt).toLocaleString("en-US")}</dd>
                </div>
                <div className="flex justify-between border-b border-border/40 pb-3">
                  <dt className="text-sm font-medium text-muted-foreground">Last updated</dt>
                  <dd className="text-sm">{new Date(school.updatedAt).toLocaleString("en-US")}</dd>
                </div>
                <div className="flex justify-between pb-1">
                  <dt className="text-sm font-medium text-muted-foreground">QPay configured</dt>
                  <dd className="text-sm">{school.qpayConfig != null ? "Yes" : "No"}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

export default function SchoolDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <RoleGate allow={["SUPER_ADMIN"]}>
      <SchoolDetailContent id={id} />
    </RoleGate>
  );
}
