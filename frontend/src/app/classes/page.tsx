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

interface ClassItem {
  id: string;
  name: string;
  schoolId: string;
  teacherId: string | null;
  cctvUrl: string | null;
  school: { id: string; name: string };
  teacher: { id: string; email: string; role: string } | null;
}

function cctvDisplay(url: string | null): string {
  if (!url) return "—";
  try {
    return new URL(url).hostname;
  } catch {
    return "—";
  }
}

function ClassesContent() {
  const { token, user } = useAuth();
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetch = () =>
    api
      .get<{ classes: ClassItem[] }>("/classes", token ?? undefined)
      .then((data) => setClasses(data.classes))
      .catch((err) => {
        setError(true);
        toast.error(err instanceof Error ? err.message : "Could not load classes");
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
            <h1 className="text-xl font-semibold tracking-tight">Classes</h1>
          </div>
          {user?.role === "SCHOOL_ADMIN" && (
            <Link href="/classes/new"><Button>+ New class</Button></Link>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-muted-foreground">Could not load classes</p>
            <Button variant="outline" onClick={load}>Retry</Button>
          </div>
        ) : classes.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">
              {user?.role === "TEACHER" ? "No classes assigned yet" : "No classes yet"}
            </p>
            <p className="text-sm text-muted-foreground">
              {user?.role === "TEACHER"
                ? "When your school admin assigns you a class, it will appear here."
                : "Get started by creating the first class."}
            </p>
            {user?.role === "SCHOOL_ADMIN" && (
              <Link href="/classes/new"><Button>Create your first class</Button></Link>
            )}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {classes.map((cls) => (
              <Card key={cls.id} className="transition-all hover:-translate-y-0.5 hover:shadow-md">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold">{cls.name}</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {cls.teacher ? cls.teacher.email : <em>Unassigned</em>}
                  </p>
                </CardHeader>
                <CardContent className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">{cctvDisplay(cls.cctvUrl)}</p>
                  <Link href={`/classes/${cls.id}`}><Button variant="outline" size="sm">View</Button></Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default function ClassesPage() {
  return (
    <RoleGate allow={["SCHOOL_ADMIN", "TEACHER"]}>
      <ClassesContent />
    </RoleGate>
  );
}
