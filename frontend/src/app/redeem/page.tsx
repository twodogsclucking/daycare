"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/api";

const schema = z.object({
  code: z
    .string()
    .trim()
    .min(8, "Code must be 8 characters")
    .max(8, "Code must be 8 characters")
    .regex(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]+$/i, "Invalid characters in code"),
});

type FormData = z.infer<typeof schema>;

function RedeemForm() {
  const { token } = useAuth();
  const [linkedStudentId, setLinkedStudentId] = useState<string | null>(null);
  const [linkedStudentName, setLinkedStudentName] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (linkedStudentId === null) return;
    api
      .get<{ student: { id: string; name: string } }>(`/students/${linkedStudentId}`, token ?? undefined)
      .then((data) => setLinkedStudentName(data.student.name))
      .catch(() => {
        // Best-effort name lookup; the success message stands without it.
      });
  }, [linkedStudentId, token]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    try {
      const res = await api.post<{ studentId: string; linkedAt: string }>(
        "/parent-links/redeem",
        { code: data.code.trim().toUpperCase() },
        token ?? undefined,
      );
      setLinkedStudentId(res.studentId);
      toast.success("Linked to student");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not redeem code");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
          <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
            ← Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-10">
        {linkedStudentId !== null ? (
          <Card className="shadow-lg">
            <CardHeader className="pb-4">
              <CardTitle className="text-2xl font-bold">You are now linked</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {linkedStudentName !== null ? (
                <p className="text-sm">
                  Your account is now linked to <span className="font-semibold">{linkedStudentName}</span>.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Your account is now linked to the student.
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Student ID: <span className="font-mono">{linkedStudentId}</span>
              </p>
            </CardContent>
            <CardFooter className="flex gap-2">
              <Link href="/children"><Button>View my children</Button></Link>
              <Link href="/dashboard"><Button variant="outline">Back to dashboard</Button></Link>
            </CardFooter>
          </Card>
        ) : (
          <Card className="shadow-lg">
            <CardHeader className="pb-4">
              <CardTitle className="text-2xl font-bold">Link to a student</CardTitle>
            </CardHeader>

            <form onSubmit={handleSubmit(onSubmit)} noValidate>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="code">Link code</Label>
                  <Input
                    id="code"
                    type="text"
                    placeholder="e.g. ABC23DEF"
                    autoCapitalize="characters"
                    inputMode="text"
                    {...register("code")}
                    className={`font-mono uppercase tracking-widest text-lg ${errors.code ? "border-destructive focus-visible:ring-destructive" : ""}`}
                  />
                  {errors.code && (
                    <p className="text-xs text-destructive">{errors.code.message}</p>
                  )}
                </div>
              </CardContent>

              <CardFooter className="pt-2">
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Redeeming…
                    </>
                  ) : (
                    "Redeem code"
                  )}
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}
      </main>
    </div>
  );
}

export default function RedeemPage() {
  return (
    <RoleGate allow={["PARENT"]}>
      <RedeemForm />
    </RoleGate>
  );
}
