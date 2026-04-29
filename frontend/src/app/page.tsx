import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Nav */}
      <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🌱</span>
            <span className="text-xl font-semibold tracking-tight text-foreground">
              Daycare<span className="text-primary">.mn</span>
            </span>
          </div>
          <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground sm:flex">
            <a href="#features" className="transition-colors hover:text-foreground">Features</a>
            <a href="#roles" className="transition-colors hover:text-foreground">For Who</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login"><Button variant="ghost" size="sm">Sign In</Button></Link>
            <Link href="/register"><Button size="sm">Get Started</Button></Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        {/* Hero */}
        <section className="relative flex flex-col items-center justify-center overflow-hidden px-6 py-28 text-center">
          {/* Decorative blobs */}
          <div className="pointer-events-none absolute -top-24 left-1/4 h-96 w-96 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 right-1/4 h-80 w-80 translate-x-1/2 rounded-full bg-accent/30 blur-3xl" />

          <div className="relative mx-auto max-w-3xl">
            <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-secondary-foreground">
              🇲🇳 Built for Mongolia
            </span>
            <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Where parents &amp; teachers
              <span className="block text-primary">grow together</span>
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
              Daycare.mn connects kindergartens, parents, and teachers on a single platform —
              real-time updates, private logs, live CCTV, and seamless payments.
            </p>
            <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <Button size="lg" className="min-w-44 shadow-md transition-transform hover:scale-105">
                Start Free Trial
              </Button>
              <Button variant="outline" size="lg" className="min-w-44">
                See How It Works
              </Button>
            </div>
          </div>
        </section>

        {/* Feature cards */}
        <section
          id="features"
          className="mx-auto grid w-full max-w-6xl gap-6 px-6 py-20 sm:grid-cols-2 lg:grid-cols-3"
        >
          {features.map((f) => (
            <div
              key={f.title}
              className="group rounded-2xl border border-border bg-card p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
            >
              <span className="text-3xl">{f.icon}</span>
              <h3 className="mt-4 text-base font-semibold text-foreground">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.description}</p>
            </div>
          ))}
        </section>

        {/* Role section */}
        <section
          id="roles"
          className="bg-secondary/40 px-6 py-20"
        >
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground">
              One platform, every role
            </h2>
            <p className="mt-4 text-muted-foreground">
              Tailored experiences for everyone in the kindergarten ecosystem.
            </p>
            <div className="mt-12 grid gap-6 sm:grid-cols-3">
              {roles.map((r) => (
                <div
                  key={r.label}
                  className="flex flex-col items-center rounded-xl bg-card p-6 shadow-sm"
                >
                  <span className="text-4xl">{r.icon}</span>
                  <p className="mt-3 font-semibold text-foreground">{r.label}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{r.blurb}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card px-6 py-8 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Daycare.mn · Built with ❤️ in Ulaanbaatar
      </footer>
    </div>
  );
}

const features = [
  {
    icon: "📸",
    title: "Daily Photo Logs",
    description: "Teachers post private drop-off and pick-up logs with photos — parents stay informed instantly.",
  },
  {
    icon: "📢",
    title: "Class Newsfeed",
    description: "Share activities, announcements, and milestones with families in a beautiful class feed.",
  },
  {
    icon: "💬",
    title: "Real-time Chat",
    description: "Direct messaging between parents and teachers, powered by Socket.io for instant delivery.",
  },
  {
    icon: "📹",
    title: "Live CCTV",
    description: "Parents can check in on their child's classroom via secure, low-latency WebRTC streams.",
  },
  {
    icon: "💳",
    title: "QPay Integration",
    description: "Generate and track tuition invoices. Parents pay in seconds via Mongolia's leading payment system.",
  },
  {
    icon: "🔐",
    title: "Role-Based Access",
    description: "Super admins, school admins, teachers, and parents each see only what they need.",
  },
];

const roles = [
  { icon: "👩‍🏫", label: "Teachers", blurb: "Log activities, post updates, and message parents effortlessly." },
  { icon: "👨‍👩‍👧", label: "Parents", blurb: "Stay connected, view logs, watch live streams, and pay fees." },
  { icon: "🏫", label: "Admins", blurb: "Manage classes, staff, students, and billing from one dashboard." },
];
