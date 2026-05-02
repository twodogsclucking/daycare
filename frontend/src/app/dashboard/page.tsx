"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

const ROLE_NAV: Record<string, { href: string; label: string; icon: string }[]> = {
  SUPER_ADMIN: [
    { href: "/schools", label: "Schools", icon: "🏫" },
    { href: "/settings/account", label: "Account", icon: "👤" },
  ],
  SCHOOL_ADMIN: [
    { href: "/classes", label: "Classes", icon: "🎒" },
    { href: "/students", label: "Students", icon: "👧" },
    { href: "/invoices", label: "Invoices", icon: "💳" },
    { href: "/settings/qpay", label: "QPay settings", icon: "⚙️" },
    { href: "/settings/account", label: "Account", icon: "👤" },
  ],
  TEACHER: [
    { href: "/my-students", label: "My students", icon: "👧" },
    { href: "/classes", label: "Classes", icon: "🎒" },
    { href: "/messages", label: "Messages", icon: "💬" },
    { href: "/settings/account", label: "Account", icon: "👤" },
  ],
  PARENT: [
    { href: "/children", label: "My children", icon: "👨‍👩‍👧" },
    { href: "/redeem", label: "Link to a student", icon: "🔑" },
    { href: "/invoices", label: "Invoices", icon: "💳" },
    { href: "/messages", label: "Messages", icon: "💬" },
    { href: "/settings/account", label: "Account", icon: "👤" },
  ],
};

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  SCHOOL_ADMIN: "School Admin",
  TEACHER: "Teacher",
  PARENT: "Parent",
};

const ROLE_ICONS: Record<string, string> = {
  SUPER_ADMIN: "⚙️",
  SCHOOL_ADMIN: "🏫",
  TEACHER: "👩‍🏫",
  PARENT: "👨‍👩‍👧",
};

export default function DashboardPage() {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [isLoading, user, router]);

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const roleLabel = ROLE_LABELS[user.role] ?? user.role;
  const roleIcon = ROLE_ICONS[user.role] ?? "👤";

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top nav */}
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <span className="text-xl font-semibold tracking-tight">
            🌱 Daycare<span className="text-primary">.mn</span>
          </span>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:block">{user.email}</span>
            <Button variant="outline" size="sm" onClick={handleLogout}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        {/* Welcome banner */}
        <div className="mb-8 rounded-2xl bg-primary/10 px-8 py-6">
          <p className="text-sm font-medium text-primary">{roleIcon} {roleLabel}</p>
          <h1 className="mt-1 text-2xl font-bold text-foreground">
            Welcome back, <span className="text-primary">{user.email.split("@")[0]}</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your dashboard is being built. More features are on the way!
          </p>
        </div>

        {/* Role-keyed nav strip */}
        {(ROLE_NAV[user.role] ?? []).length > 0 && (
          <div className="mb-8 flex flex-wrap gap-3">
            {(ROLE_NAV[user.role] ?? []).map((item) => (
              <Link key={item.href} href={item.href}>
                <Button variant="outline">{item.icon} {item.label}</Button>
              </Link>
            ))}
          </div>
        )}

        {/* Placeholder stat cards */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {placeholders.map((p) => (
            <Card key={p.label} className="transition-all hover:-translate-y-0.5 hover:shadow-md">
              <CardHeader className="pb-2">
                <span className="text-3xl">{p.icon}</span>
                <CardTitle className="mt-2 text-base font-semibold">{p.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">{p.description}</p>
                <p className="mt-3 text-3xl font-bold text-foreground">{p.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}

const placeholders = [
  { icon: "👧", label: "Children", description: "Students in your class", value: "—" },
  { icon: "📢", label: "Posts", description: "Newsfeed updates this week", value: "—" },
  { icon: "💬", label: "Messages", description: "Unread conversations", value: "—" },
  { icon: "📋", label: "Daily Logs", description: "Logs filed today", value: "—" },
  { icon: "💳", label: "Invoices", description: "Pending payments", value: "—" },
  { icon: "📹", label: "CCTV", description: "Active camera streams", value: "—" },
];
