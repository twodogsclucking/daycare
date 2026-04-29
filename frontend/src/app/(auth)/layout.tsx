import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      {/* Background decoration */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/3 h-[500px] w-[500px] rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -bottom-40 right-1/4 h-[400px] w-[400px] rounded-full bg-accent/20 blur-3xl" />
      </div>

      <Link href="/" className="mb-8 flex items-center gap-2 text-2xl font-semibold tracking-tight">
        <span>🌱</span>
        <span>Daycare<span className="text-primary">.mn</span></span>
      </Link>

      {children}
    </div>
  );
}
