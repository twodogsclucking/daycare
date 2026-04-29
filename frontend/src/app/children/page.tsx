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

interface StudentItem {
  id: string;
  name: string;
  classId: string;
  parentId: string | null;
  class: { id: string; name: string };
}

function ChildrenContent() {
  const { token } = useAuth();
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetch = () =>
    api
      .get<{ students: StudentItem[] }>("/students", token ?? undefined)
      .then((data) => setStudents(data.students))
      .catch((err) => {
        setError(true);
        toast.error(err instanceof Error ? err.message : "Could not load children");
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
            <h1 className="text-xl font-semibold tracking-tight">My children</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-muted-foreground">Could not load children</p>
            <Button variant="outline" onClick={load}>Retry</Button>
          </div>
        ) : students.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">No children linked yet</p>
            <p className="text-sm text-muted-foreground">Use a link code from your child&apos;s school to connect your account.</p>
            <Link href="/redeem"><Button>Link to a student</Button></Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {students.map((student) => (
              <Card key={student.id} className="transition-all hover:-translate-y-0.5 hover:shadow-md">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold">{student.name}</CardTitle>
                  <p className="text-xs text-muted-foreground">{student.class.name}</p>
                </CardHeader>
                <CardContent className="flex items-center justify-end">
                  <Link href={`/children/${student.id}`}><Button variant="outline" size="sm">View</Button></Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default function ChildrenPage() {
  return (
    <RoleGate allow={["PARENT"]}>
      <ChildrenContent />
    </RoleGate>
  );
}
