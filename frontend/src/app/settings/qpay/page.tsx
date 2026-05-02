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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/providers/AuthProvider";
import { useMySchool } from "@/hooks/useMySchool";
import { api } from "@/lib/api";

interface QPayConfigState {
  configured: boolean;
  username: string | null;
  invoiceCode: string | null;
  passwordMasked: string | null;
  callbackSecretConfigured: boolean;
}

const schema = z.object({
  username: z.string().min(1, "Username is required").max(100, "Max 100 characters"),
  password: z.string().min(1, "Password is required").max(500, "Max 500 characters"),
  invoiceCode: z.string().min(1, "Invoice code is required").max(100, "Max 100 characters"),
});

type FormData = z.infer<typeof schema>;

function QPaySettingsContent() {
  const { token } = useAuth();
  const { school, isLoading: schoolLoading, error: schoolError } = useMySchool();

  const [config, setConfig] = useState<QPayConfigState | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (!school) return;
    api
      .get<QPayConfigState>(`/schools/${school.id}/qpay-config`, token ?? undefined)
      .then((data) => setConfig(data))
      .catch((err) => toast.error(err instanceof Error ? err.message : "Could not load QPay config"))
      .finally(() => setConfigLoading(false));
  }, [school, token]);

  const onSubmit = async (data: FormData) => {
    if (!school) return;
    setIsSubmitting(true);
    setRevealedSecret(null);
    try {
      const res = await api.put<QPayConfigState & { callbackSecret?: string | null }>(
        `/schools/${school.id}/qpay-config`,
        data,
        token ?? undefined,
      );
      if (res.callbackSecret) {
        setRevealedSecret(res.callbackSecret);
      }
      setConfig({
        configured: res.configured,
        username: res.username,
        invoiceCode: res.invoiceCode,
        passwordMasked: res.passwordMasked,
        callbackSecretConfigured: res.callbackSecretConfigured,
      });
      reset();
      toast.success("QPay configuration saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save QPay config");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClear = async () => {
    if (!school) return;
    if (!window.confirm("Clear QPay configuration? The callback secret will be permanently deleted.")) return;
    setIsClearing(true);
    setRevealedSecret(null);
    try {
      const res = await api.post<QPayConfigState>(
        `/schools/${school.id}/qpay-config/clear`,
        {},
        token ?? undefined,
      );
      setConfig(res);
      toast.success("QPay configuration cleared");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not clear QPay config");
    } finally {
      setIsClearing(false);
    }
  };

  if (schoolLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (schoolError || !school) {
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-muted-foreground">
          {schoolError?.message ?? "No school found for this account."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Current status */}
      <Card className="shadow-sm">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-semibold">Current configuration</CardTitle>
        </CardHeader>
        <CardContent>
          {configLoading ? (
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Loading…</span>
            </div>
          ) : config ? (
            <dl className="space-y-3">
              <div className="flex justify-between">
                <dt className="text-sm font-medium text-muted-foreground">Status</dt>
                <dd>
                  <span
                    className={
                      config.configured
                        ? "rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800"
                        : "rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800"
                    }
                  >
                    {config.configured ? "Configured" : "Not configured"}
                  </span>
                </dd>
              </div>
              {config.configured && (
                <>
                  <div className="flex justify-between border-t border-border/40 pt-3">
                    <dt className="text-sm font-medium text-muted-foreground">Username</dt>
                    <dd className="text-sm font-mono">{config.username}</dd>
                  </div>
                  <div className="flex justify-between border-t border-border/40 pt-3">
                    <dt className="text-sm font-medium text-muted-foreground">Password</dt>
                    <dd className="text-sm font-mono">{config.passwordMasked}</dd>
                  </div>
                  <div className="flex justify-between border-t border-border/40 pt-3">
                    <dt className="text-sm font-medium text-muted-foreground">Invoice code</dt>
                    <dd className="text-sm font-mono">{config.invoiceCode}</dd>
                  </div>
                  <div className="flex justify-between border-t border-border/40 pt-3">
                    <dt className="text-sm font-medium text-muted-foreground">Callback secret</dt>
                    <dd className="text-sm">
                      {config.callbackSecretConfigured ? "Configured" : "Not set"}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          ) : null}
        </CardContent>
      </Card>

      {/* One-time secret reveal */}
      {revealedSecret && (
        <Card className="border-amber-300 bg-amber-50 shadow-sm dark:border-amber-700 dark:bg-amber-950">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-amber-800 dark:text-amber-300">
              Save your callback secret now
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-amber-700 dark:text-amber-400">
              This secret is shown only once. Copy it and configure it in your QPay dashboard as the webhook signing secret.
            </p>
            <code className="block break-all rounded bg-amber-100 px-3 py-2 text-sm font-mono text-amber-900 dark:bg-amber-900 dark:text-amber-100">
              {revealedSecret}
            </code>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() =>
                navigator.clipboard
                  .writeText(revealedSecret)
                  .then(() => toast.success("Copied"))
                  .catch(() => toast.error("Could not copy"))
              }
            >
              Copy secret
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Set / update form */}
      <Card className="shadow-sm">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-semibold">
            {config?.configured ? "Update configuration" : "Set up QPay"}
          </CardTitle>
        </CardHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                placeholder="QPay merchant username"
                {...register("username")}
                className={errors.username ? "border-destructive focus-visible:ring-destructive" : ""}
              />
              {errors.username && (
                <p className="text-xs text-destructive">{errors.username.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="QPay merchant password"
                {...register("password")}
                className={errors.password ? "border-destructive focus-visible:ring-destructive" : ""}
              />
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="invoiceCode">Invoice code</Label>
              <Input
                id="invoiceCode"
                placeholder="e.g. DAYCARE_INV"
                {...register("invoiceCode")}
                className={errors.invoiceCode ? "border-destructive focus-visible:ring-destructive" : ""}
              />
              {errors.invoiceCode && (
                <p className="text-xs text-destructive">{errors.invoiceCode.message}</p>
              )}
            </div>
          </CardContent>

          <CardContent className="flex flex-wrap items-center gap-3 pt-0">
            <Button type="submit" disabled={isSubmitting || isClearing}>
              {isSubmitting ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</>
              ) : (
                "Save configuration"
              )}
            </Button>
            {config?.configured && (
              <Button
                type="button"
                variant="destructive"
                onClick={handleClear}
                disabled={isSubmitting || isClearing}
              >
                {isClearing ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Clearing…</>
                ) : (
                  "Clear configuration"
                )}
              </Button>
            )}
          </CardContent>
        </form>
      </Card>
    </div>
  );
}

export default function QPaySettingsPage() {
  return (
    <RoleGate allow={["SCHOOL_ADMIN"]}>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-6xl items-center px-6">
            <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
              ← Dashboard
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
          <h1 className="mb-6 text-2xl font-bold">QPay Settings</h1>
          <QPaySettingsContent />
        </main>
      </div>
    </RoleGate>
  );
}
