"use client";

import { useEffect, useState } from "react";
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

function SchoolsContent() {
  const { token } = useAuth();
  const [schools, setSchools] = useState<School[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetch = () =>
    api
      .get<{ schools: School[] }>("/schools", token ?? undefined)
      .then((data) => setSchools(data.schools))
      .catch((err) => {
        setError(true);
        toast.error(err instanceof Error ? err.message : "Could not load schools");
      })
      .finally(() => setIsLoading(false));

  const load = () => {
    setIsLoading(true);
    setError(false);
    fetch();
  };

  useEffect(() => {
    fetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
              ← Dashboard
            </Link>
            <h1 className="text-xl font-semibold tracking-tight">Schools</h1>
          </div>
          <Link href="/schools/new"><Button>+ New school</Button></Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-muted-foreground">Could not load schools</p>
            <Button variant="outline" onClick={load}>Retry</Button>
          </div>
        ) : schools.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">No schools yet</p>
            <p className="text-sm text-muted-foreground">Get started by creating the first school.</p>
            <Link href="/schools/new"><Button>Create your first school</Button></Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {schools.map((school) => (
              <Card key={school.id} className="transition-all hover:-translate-y-0.5 hover:shadow-md">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold">{school.name}</CardTitle>
                  <p className="text-xs text-muted-foreground">{school.superAdmin.email}</p>
                </CardHeader>
                <CardContent className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    {new Date(school.createdAt).toLocaleDateString("en-US")}
                  </p>
                  <Link href={`/schools/${school.id}`}><Button variant="outline" size="sm">View</Button></Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default function SchoolsPage() {
  return (
    <RoleGate allow={["SUPER_ADMIN"]}>
      <SchoolsContent />
    </RoleGate>
  );
}
