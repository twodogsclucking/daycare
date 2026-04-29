"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { RoleGate } from "@/components/RoleGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/providers/AuthProvider";
import { useMySchool } from "@/hooks/useMySchool";
import { api } from "@/lib/api";

interface ClassChoice {
  id: string;
  name: string;
}

const schema = z.object({
  name: z
    .string()
    .min(2, "Student name must be at least 2 characters")
    .max(120, "Student name is too long"),
  classId: z.string().min(1, "Please select a class"),
});

type FormData = z.infer<typeof schema>;

function CreateStudentForm() {
  const router = useRouter();
  const { token } = useAuth();
  const { school, isLoading: schoolLoading, error: schoolError } = useMySchool();
  const [classes, setClasses] = useState<ClassChoice[]>([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const fetchClasses = () =>
    api
      .get<{ classes: ClassChoice[] }>("/classes", token ?? undefined)
      .then((data) => setClasses(data.classes))
      .catch(() => setClasses([]))
      .finally(() => setClassesLoading(false));

  useEffect(() => {
    fetchClasses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    try {
      const res = await api.post<{ student: { id: string } }>(
        "/students",
        { name: data.name, classId: data.classId },
        token ?? undefined,
      );
      toast.success("Student created");
      router.push(`/students/${res.student.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create student");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (schoolLoading || classesLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (schoolError || !school) {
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
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">No school assigned</p>
            <p className="text-sm text-muted-foreground">
              {schoolError?.message ?? "Your account has no school assigned yet."}
            </p>
            <Link href="/dashboard"><Button variant="outline">Back to dashboard</Button></Link>
          </div>
        </main>
      </div>
    );
  }

  if (classes.length === 0) {
    return (
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
            <Link href="/students" className="text-sm text-muted-foreground hover:text-foreground">
              ← Students
            </Link>
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-10">
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-lg font-medium">No classes yet</p>
            <p className="text-sm text-muted-foreground">
              Create a class first before adding students.
            </p>
            <Link href="/classes/new"><Button>Create a class</Button></Link>
            <Link href="/dashboard">
              <Button variant="outline">Back to dashboard</Button>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
          <Link href="/students" className="text-sm text-muted-foreground hover:text-foreground">
            ← Students
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-10">
        <Card className="shadow-lg">
          <CardHeader className="pb-4">
            <CardTitle className="text-2xl font-bold">Create a student</CardTitle>
          </CardHeader>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name">Student name</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="e.g. Bat-Erdene"
                  {...register("name")}
                  className={errors.name ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {errors.name && (
                  <p className="text-xs text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="classId">Class</Label>
                <select
                  id="classId"
                  {...register("classId")}
                  className={`flex h-10 w-full rounded-md border bg-background px-3 py-2 text-sm ring-offset-background ${errors.classId ? "border-destructive focus-visible:ring-destructive" : "border-input"}`}
                >
                  <option value="">Select a class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                {errors.classId && (
                  <p className="text-xs text-destructive">{errors.classId.message}</p>
                )}
              </div>
            </CardContent>

            <CardFooter className="pt-2">
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating…
                  </>
                ) : (
                  "Create student"
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </main>
    </div>
  );
}

export default function CreateStudentPage() {
  return (
    <RoleGate allow={["SCHOOL_ADMIN"]}>
      <CreateStudentForm />
    </RoleGate>
  );
}
