"use client";

import { useState } from "react";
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

const schema = z.object({
  name: z
    .string()
    .min(2, "Class name must be at least 2 characters")
    .max(120, "Class name is too long"),
  teacherId: z.string().trim().optional().or(z.literal("")),
  cctvUrl: z.string().trim().optional().or(z.literal("")),
});

type FormData = z.infer<typeof schema>;

function CreateClassForm() {
  const router = useRouter();
  const { token } = useAuth();
  const { school, isLoading: schoolLoading, error: schoolError } = useMySchool();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    if (!school) return;
    setIsSubmitting(true);
    try {
      const payload: { name: string; schoolId: string; teacherId?: string; cctvUrl?: string } = {
        name: data.name,
        schoolId: school.id,
      };
      if (data.teacherId && data.teacherId.trim()) payload.teacherId = data.teacherId.trim();
      if (data.cctvUrl && data.cctvUrl.trim()) payload.cctvUrl = data.cctvUrl.trim();

      const res = await api.post<{ class: { id: string } }>("/classes", payload, token ?? undefined);
      toast.success("Class created");
      router.push(`/classes/${res.class.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create class");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (schoolLoading) {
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

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
          <Link href="/classes" className="text-sm text-muted-foreground hover:text-foreground">
            ← Classes
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-10">
        <Card className="shadow-lg">
          <CardHeader className="pb-4">
            <CardTitle className="text-2xl font-bold">Create a class</CardTitle>
          </CardHeader>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name">Class name</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="e.g. Group A"
                  {...register("name")}
                  className={errors.name ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {errors.name && (
                  <p className="text-xs text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="teacherId">Teacher ID <span className="text-muted-foreground">(optional)</span></Label>
                <Input
                  id="teacherId"
                  type="text"
                  placeholder="Teacher user ID (optional)"
                  {...register("teacherId")}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="cctvUrl">CCTV URL <span className="text-muted-foreground">(optional)</span></Label>
                <Input
                  id="cctvUrl"
                  type="text"
                  placeholder="rtsp://... (optional)"
                  {...register("cctvUrl")}
                />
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
                  "Create class"
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </main>
    </div>
  );
}

export default function CreateClassPage() {
  return (
    <RoleGate allow={["SCHOOL_ADMIN"]}>
      <CreateClassForm />
    </RoleGate>
  );
}
