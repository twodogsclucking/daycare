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
import { LogList, type LogItem } from "@/components/LogList";

interface StudentDetail {
  id: string;
  name: string;
  classId: string;
  parentId: string | null;
  class: { id: string; name: string; schoolId: string; teacherId: string | null };
}

function ChildDetailContent({ id }: { id: string }) {
  const { token } = useAuth();
  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsError, setLogsError] = useState(false);

  useEffect(() => {
    api
      .get<{ student: StudentDetail }>(`/students/${id}`, token ?? undefined)
      .then((data) => setStudent(data.student))
      .catch((err) => {
        setNotFound(true);
        toast.error(err instanceof Error ? err.message : "Could not load student");
      })
      .finally(() => setIsLoading(false));
  }, [id, token]);

  useEffect(() => {
    api
      .get<{ logs: LogItem[] }>(`/students/${id}/logs?limit=20`, token ?? undefined)
      .then((data) => setLogs(data.logs))
      .catch(() => setLogsError(true))
      .finally(() => setLogsLoading(false));
  }, [id, token]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
          <Link href="/children" className="text-sm text-muted-foreground hover:text-foreground">
            ← My children
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : notFound || !student ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">Student not found</p>
            <Link href="/children"><Button variant="outline">Back to my children</Button></Link>
          </div>
        ) : (
          <>
            <Card className="shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-2xl font-bold">{student.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="space-y-4">
                  <div className="flex justify-between border-b border-border/40 pb-3">
                    <dt className="text-sm font-medium text-muted-foreground">Student ID</dt>
                    <dd className="text-sm font-mono">{student.id}</dd>
                  </div>
                  <div className="flex justify-between border-b border-border/40 pb-3">
                    <dt className="text-sm font-medium text-muted-foreground">Name</dt>
                    <dd className="text-sm">{student.name}</dd>
                  </div>
                  <div className="flex justify-between pb-1">
                    <dt className="text-sm font-medium text-muted-foreground">Class</dt>
                    <dd className="text-sm">{student.class.name}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/children/${student.id}/class-feed`}>
                <Button variant="outline" size="sm">View class feed</Button>
              </Link>
              <Link href={`/invoices?studentId=${student.id}`}>
                <Button variant="outline" size="sm">View invoices</Button>
              </Link>
              {student.class.teacherId !== null && (
                <Link href={`/messages/${student.class.teacherId}`}>
                  <Button variant="outline" size="sm">Message teacher</Button>
                </Link>
              )}
            </div>

            <section className="mt-6">
              <h2 className="mb-3 text-lg font-semibold">Recent logs</h2>
              {logsLoading ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : logsError ? (
                <p className="text-sm text-muted-foreground">Could not load logs.</p>
              ) : (
                <LogList logs={logs} />
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default function ChildDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <RoleGate allow={["PARENT"]}>
      <ChildDetailContent id={id} />
    </RoleGate>
  );
}
