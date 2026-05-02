"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/api";

interface StudentOption {
  id: string;
  name: string;
}

const schema = z.object({
  studentId: z.string().min(1, "Please select a student"),
  amount: z
    .string()
    .min(1, "Amount is required")
    .refine(
      (v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0 && Number(v) <= 99999999.99,
      "Amount must be a positive number with up to 2 decimals",
    ),
});

type FormData = z.infer<typeof schema>;

function CreateInvoiceForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefillStudentId = searchParams.get("studentId");
  const { token } = useAuth();
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(true);
  const [studentsError, setStudentsError] = useState(false);
  const [studentsRetryTick, setStudentsRetryTick] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  useEffect(() => {
    api
      .get<{ students: StudentOption[] }>("/students?limit=100", token ?? undefined)
      .then((data) => {
        setStudents(data.students);
        if (prefillStudentId && data.students.some((s) => s.id === prefillStudentId)) {
          setValue("studentId", prefillStudentId);
        }
      })
      .catch(() => setStudentsError(true))
      .finally(() => setStudentsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, studentsRetryTick]);

  const handleStudentsRetry = () => {
    setStudentsError(false);
    setStudentsLoading(true);
    setStudentsRetryTick((t) => t + 1);
  };

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    try {
      const res = await api.post<{ invoice: { id: string } }>(
        "/invoices",
        { studentId: data.studentId, amount: data.amount },
        token ?? undefined,
      );
      toast.success("Invoice created");
      router.push(`/invoices/${res.invoice.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create invoice");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
          <Link href="/invoices" className="text-sm text-muted-foreground hover:text-foreground">
            ← Invoices
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-10">
        <Card className="shadow-lg">
          <CardHeader className="pb-4">
            <CardTitle className="text-2xl font-bold">New invoice</CardTitle>
          </CardHeader>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="studentId">Student</Label>
                {studentsError ? (
                  <div className="flex flex-col items-start gap-2">
                    <p className="text-sm text-muted-foreground">Could not load students.</p>
                    <Button type="button" variant="outline" size="sm" onClick={handleStudentsRetry}>
                      Retry
                    </Button>
                  </div>
                ) : !studentsLoading && students.length === 0 ? (
                  <div className="flex flex-col items-start gap-2">
                    <p className="text-sm text-muted-foreground">
                      You have no students yet. Add one before creating an invoice.
                    </p>
                    <Link href="/students/new">
                      <Button type="button" variant="outline" size="sm">Add a student</Button>
                    </Link>
                  </div>
                ) : (
                  <select
                    id="studentId"
                    {...register("studentId")}
                    disabled={studentsLoading}
                    className={`flex h-10 w-full rounded-md border bg-background px-3 py-2 text-sm ring-offset-background disabled:opacity-50 ${
                      errors.studentId ? "border-destructive" : "border-input"
                    }`}
                  >
                    <option value="">
                      {studentsLoading ? "Loading students…" : "Select a student"}
                    </option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                )}
                {errors.studentId && (
                  <p className="text-xs text-destructive">{errors.studentId.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Amount</Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="99999999.99"
                  placeholder="0.00"
                  {...register("amount")}
                  className={errors.amount ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {errors.amount && (
                  <p className="text-xs text-destructive">{errors.amount.message}</p>
                )}
              </div>
            </CardContent>

            <CardFooter className="pt-2">
              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting || studentsLoading || (!studentsError && students.length === 0)}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating…
                  </>
                ) : (
                  "Create invoice"
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </main>
    </div>
  );
}

export default function CreateInvoicePage() {
  return (
    <RoleGate allow={["SCHOOL_ADMIN"]}>
      <CreateInvoiceForm />
    </RoleGate>
  );
}
