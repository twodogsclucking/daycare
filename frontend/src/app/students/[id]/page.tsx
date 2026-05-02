"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/api";
import { LogList, type LogItem } from "@/components/LogList";
import { FilePicker } from "@/components/FilePicker";

interface StudentDetail {
  id: string;
  name: string;
  classId: string;
  parentId: string | null;
  class: { id: string; name: string; schoolId: string; teacherId: string | null };
}

interface GeneratedLinkCode {
  code: string;
  expiresAt: string;
}

function minutesUntil(iso: string): number {
  const ms = new Date(iso).getTime() - Date.now();
  return Math.max(0, Math.round(ms / 60000));
}

function StudentDetailContent({ id }: { id: string }) {
  const { token, user } = useAuth();
  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<GeneratedLinkCode | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [logType, setLogType] = useState<"DROPOFF" | "PICKUP" | "NOTE">("NOTE");
  const [logContent, setLogContent] = useState("");
  const [logPhotoUrl, setLogPhotoUrl] = useState<string | null>(null);
  const [isSubmittingLog, setIsSubmittingLog] = useState(false);
  const [teacherLogs, setTeacherLogs] = useState<LogItem[]>([]);
  const [teacherLogsLoading, setTeacherLogsLoading] = useState(true);
  const [teacherLogsError, setTeacherLogsError] = useState(false);
  const [teacherLogsTick, setTeacherLogsTick] = useState(0);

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
    if (user?.role !== "TEACHER") return;
    api
      .get<{ logs: LogItem[] }>(`/students/${id}/logs?limit=20`, token ?? undefined)
      .then((data) => setTeacherLogs(data.logs))
      .catch(() => setTeacherLogsError(true))
      .finally(() => setTeacherLogsLoading(false));
  }, [id, token, teacherLogsTick, user?.role]);

  const backHref = user?.role === "TEACHER" ? "/my-students" : "/students";
  const backLabel = user?.role === "TEACHER" ? "← My students" : "← Students";

  const handleCopyCode = async () => {
    if (!generatedCode) return;
    try {
      await navigator.clipboard.writeText(generatedCode.code);
      toast.success("Code copied");
    } catch {
      toast.error("Could not copy — please copy manually");
    }
  };

  const handleSubmitLog = async () => {
    if (!student) return;
    const trimmed = logContent.trim();
    if (trimmed.length === 0 || trimmed.length > 2000) {
      toast.error("Content must be 1-2000 characters");
      return;
    }
    setIsSubmittingLog(true);
    try {
      await api.post(
        "/student-logs",
        { studentId: student.id, type: logType, content: trimmed, ...(logPhotoUrl ? { photoUrl: logPhotoUrl } : {}) },
        token ?? undefined,
      );
      toast.success("Log entry saved");
      setLogContent("");
      setLogType("NOTE");
      setLogPhotoUrl(null);
      setTeacherLogsTick((t) => t + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save log");
    } finally {
      setIsSubmittingLog(false);
    }
  };

  const handleGenerateCode = async () => {
    if (!student) return;
    setIsGenerating(true);
    try {
      const res = await api.post<{ linkCode: { code: string; expiresAt: string } }>(
        "/parent-links/generate",
        { studentId: student.id },
        token ?? undefined,
      );
      setGeneratedCode({ code: res.linkCode.code, expiresAt: res.linkCode.expiresAt });
      toast.success("Link code generated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate link code");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
          <Link href={backHref} className="text-sm text-muted-foreground hover:text-foreground">
            {backLabel}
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
            <Link href={backHref}><Button variant="outline">{user?.role === "TEACHER" ? "Back to my students" : "Back to students"}</Button></Link>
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
                  <div className="flex justify-between border-b border-border/40 pb-3">
                    <dt className="text-sm font-medium text-muted-foreground">Class</dt>
                    <dd className="text-sm">{student.class.name}</dd>
                  </div>
                  <div className="flex justify-between pb-1">
                    <dt className="text-sm font-medium text-muted-foreground">Parent</dt>
                    <dd className="text-sm">
                      {student.parentId
                        ? <span className="font-mono">{student.parentId}</span>
                        : <em className="text-muted-foreground">Unlinked</em>}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            <Card className="mt-6 shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg font-semibold">Parent link code</CardTitle>
              </CardHeader>
              <CardContent>
                {student.parentId !== null ? (
                  <p className="text-sm text-muted-foreground">This student is already linked to a parent.</p>
                ) : generatedCode === null ? (
                  <div className="flex flex-col items-start gap-3">
                    <p className="text-sm text-muted-foreground">
                      Generate a one-time code and share it with the parent. They redeem it on the parent app to link their account to this student.
                    </p>
                    <Button onClick={handleGenerateCode} disabled={isGenerating}>
                      {isGenerating ? (
                        <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Generating…</>
                      ) : (
                        "Generate link code"
                      )}
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col items-start gap-4">
                    <p className="text-sm text-muted-foreground">Share this code with the parent:</p>
                    <p className="font-mono text-3xl font-bold tracking-widest">{generatedCode.code}</p>
                    <p className="text-xs text-muted-foreground">
                      Expires in {minutesUntil(generatedCode.expiresAt)} minutes
                    </p>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={handleCopyCode}>Copy code</Button>
                      <Button variant="outline" size="sm" onClick={handleGenerateCode} disabled={isGenerating}>
                        {isGenerating ? "Generating…" : "Generate again"}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
            {user?.role === "SCHOOL_ADMIN" && (
              <Card className="mt-6 shadow-sm">
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg font-semibold">Invoices</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-3">
                  <Link href={`/invoices?studentId=${student.id}`}>
                    <Button variant="outline">View invoices</Button>
                  </Link>
                  <Link href={`/invoices/new?studentId=${student.id}`}>
                    <Button>+ New invoice</Button>
                  </Link>
                </CardContent>
              </Card>
            )}

            {user?.role === "TEACHER" && (
              <Card className="mt-6 shadow-sm">
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg font-semibold">Parent</CardTitle>
                </CardHeader>
                <CardContent>
                  {student.parentId !== null ? (
                    <Link href={`/messages/${student.parentId}`}>
                      <Button variant="outline" size="sm">Message parent</Button>
                    </Link>
                  ) : (
                    <p className="text-sm text-muted-foreground">No parent linked yet.</p>
                  )}
                </CardContent>
              </Card>
            )}

            {user?.role === "TEACHER" && (
              <Card className="mt-6 shadow-sm">
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg font-semibold">Add log entry</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="log-type">Type</Label>
                      <select
                        id="log-type"
                        value={logType}
                        onChange={(e) => setLogType(e.target.value as "DROPOFF" | "PICKUP" | "NOTE")}
                        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="NOTE">Note</option>
                        <option value="DROPOFF">Drop-off</option>
                        <option value="PICKUP">Pick-up</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="log-content">Content</Label>
                      <textarea
                        id="log-content"
                        value={logContent}
                        onChange={(e) => setLogContent(e.target.value)}
                        placeholder="What happened?"
                        rows={4}
                        maxLength={2000}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      />
                      <p className="text-xs text-muted-foreground">{logContent.length} / 2000</p>
                    </div>
                    <FilePicker
                      token={token ?? ""}
                      label="Attach photo (optional)"
                      onUploaded={(url) => setLogPhotoUrl(url)}
                      disabled={isSubmittingLog}
                    />
                    <Button
                      onClick={handleSubmitLog}
                      disabled={isSubmittingLog || logContent.trim().length === 0}
                      className="self-start"
                    >
                      {isSubmittingLog ? (
                        <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</>
                      ) : (
                        "Save log entry"
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {user?.role === "TEACHER" && (
              <section className="mt-6">
                <h2 className="mb-3 text-lg font-semibold">Recent logs</h2>
                {teacherLogsLoading ? (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : teacherLogsError ? (
                  <p className="text-sm text-muted-foreground">Could not load logs.</p>
                ) : (
                  <LogList logs={teacherLogs} />
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  return (
    <RoleGate allow={["SCHOOL_ADMIN", "TEACHER"]}>
      <StudentDetailContent id={id} />
    </RoleGate>
  );
}
