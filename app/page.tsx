import Link from "next/link";
import { ArrowRight, CheckCircle2, Database, GitBranchPlus, ShieldCheck, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "@/lib/auth";

const faqItems = [
  {
    question: "How does DBViz Pro connect to production databases safely?",
    answer:
      "Connections are opened only when you request schema analysis. DBViz Pro reads metadata tables and system catalogs without mutating application data.",
  },
  {
    question: "Which databases are supported today?",
    answer:
      "DBViz Pro currently supports PostgreSQL, MySQL, and SQLite. You can connect with standard connection strings and generate diagrams in one click.",
  },
  {
    question: "Can I share diagrams with other engineers?",
    answer:
      "Yes. Export diagrams as SVG, PNG, or JSON, then use the built-in share link workflow to let teammates load a schema snapshot quickly.",
  },
  {
    question: "What happens after I buy?",
    answer:
      "After checkout, Stripe webhook confirmation marks your purchase email as active. Verify that email once in the dashboard to set your access cookie.",
  },
];

export default async function HomePage() {
  const session = await auth();

  return (
    <main className="min-h-screen bg-transparent text-[#e6edf3]">
      <section className="mx-auto max-w-6xl px-6 pb-24 pt-16 md:pt-24">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <Badge className="mb-5">Built for Backend Developers and DBAs</Badge>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight text-[#f0f6fc] md:text-6xl">
              Generate interactive schema diagrams from any database
            </h1>
            <p className="mt-6 max-w-2xl text-lg text-[#8b949e]">
              Stop reverse-engineering table relationships from raw SQL. DBViz Pro turns connection strings into visual,
              navigable schema maps so teams can debug, onboard, and ship faster.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={session ? "/dashboard" : "/login?next=/dashboard"}>
                <Button size="lg">
                  {session ? "Open Dashboard" : "Start Visualizing"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href={process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK} target="_blank" rel="noreferrer">
                <Button size="lg" variant="outline">
                  Buy for $19/mo
                </Button>
              </a>
            </div>
            <p className="mt-3 text-sm text-[#6e7681]">Hosted checkout via Stripe Payment Link, no sales call required.</p>
          </div>

          <Card className="border-[#30363d] bg-[#111820]">
            <CardHeader>
              <CardTitle className="text-xl">Why teams switch to visuals</CardTitle>
              <CardDescription>
                When your schema reaches dozens of tables, docs drift and onboarding slows down.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-[#c9d1d9]">
              <div className="flex gap-3">
                <Database className="mt-0.5 h-4 w-4 text-[#79c0ff]" />
                <p>Developers lose hours tracing foreign keys manually across migrations and model files.</p>
              </div>
              <div className="flex gap-3">
                <GitBranchPlus className="mt-0.5 h-4 w-4 text-[#79c0ff]" />
                <p>Schema changes break downstream services when relationship impact is not visible early.</p>
              </div>
              <div className="flex gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 text-[#79c0ff]" />
                <p>DBAs need a reliable reference to review constraints, nullability, and key coverage quickly.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="border-y border-[#21262d] bg-[#0f141b]/80 py-16">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Connect in Seconds</CardTitle>
              <CardDescription>Paste a connection string and validate access before generating any artifact.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-[#8b949e]">
              Supports Postgres, MySQL, and SQLite with metadata-safe read operations.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">See Relationships Clearly</CardTitle>
              <CardDescription>Interactive graph view highlights table dependencies and constraint details.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-[#8b949e]">
              Pan, zoom, and inspect primary keys, foreign keys, and nullable fields in context.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Export for Reviews</CardTitle>
              <CardDescription>Share a clean diagram in design docs, incident writeups, and architecture RFCs.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-[#8b949e]">
              Download PNG, SVG, or raw JSON snapshot to keep your team aligned.
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="mx-auto max-w-3xl text-center">
          <Badge variant="success" className="mb-4">
            Simple Pricing
          </Badge>
          <h2 className="text-3xl font-semibold text-[#f0f6fc] md:text-4xl">One plan built for daily schema work</h2>
          <p className="mt-3 text-[#8b949e]">No per-seat complexity. One subscription per team workspace at $19/month.</p>
        </div>
        <Card className="mx-auto mt-8 max-w-xl border-[#2f81f7]/40 bg-[#121a24]">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-2xl">
              DBViz Pro
              <Sparkles className="h-5 w-5 text-[#79c0ff]" />
            </CardTitle>
            <CardDescription>Visual schema mapping, exports, and paywalled dashboard access.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-4xl font-semibold text-[#f0f6fc]">
              $19<span className="text-base font-medium text-[#8b949e]">/month</span>
            </p>
            <ul className="space-y-2 text-sm text-[#c9d1d9]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#3fb950]" />
                Unlimited schema generations
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#3fb950]" />
                Interactive relationship explorer
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#3fb950]" />
                SVG, PNG, and JSON exports
              </li>
            </ul>
            <a href={process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK} target="_blank" rel="noreferrer" className="block">
              <Button className="w-full" size="lg">
                Buy with Stripe
              </Button>
            </a>
            <p className="text-xs text-[#6e7681]">Checkout is hosted by Stripe. Access unlocks after webhook confirmation.</p>
          </CardContent>
        </Card>
      </section>

      <section className="border-t border-[#21262d] bg-[#0f141b]/80 py-16">
        <div className="mx-auto max-w-4xl px-6">
          <h2 className="mb-6 text-3xl font-semibold text-[#f0f6fc]">FAQ</h2>
          <div className="space-y-3">
            {faqItems.map((item) => (
              <details key={item.question} className="rounded-lg border border-[#30363d] bg-[#161b22] p-4">
                <summary className="cursor-pointer font-medium text-[#e6edf3]">{item.question}</summary>
                <p className="mt-3 text-sm text-[#8b949e]">{item.answer}</p>
              </details>
            ))}
          </div>
          <div className="mt-8 text-center">
            <Link href={session ? "/dashboard" : "/login?next=/dashboard"}>
              <Button size="lg" variant="secondary">
                {session ? "Continue to Dashboard" : "Sign In to Start"}
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
