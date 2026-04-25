import Link from "next/link";
import { Lock, LogOut, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";

import { PurchaseUnlockForm } from "@/components/PurchaseUnlockForm";
import { SchemaWorkspace } from "@/components/SchemaWorkspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { auth, signOut } from "@/lib/auth";
import { hasPaywallAccessCookie } from "@/lib/subscription";

interface DashboardPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const session = await auth();

  if (!session?.user?.email) {
    redirect("/login?next=/dashboard");
  }

  const hasPaidCookie = await hasPaywallAccessCookie();
  const resolvedParams = searchParams ? await searchParams : undefined;
  const sharedParam = typeof resolvedParams?.schema === "string" ? resolvedParams.schema : undefined;

  async function logoutAction() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <main className="min-h-screen px-4 py-6 text-[#e6edf3] md:px-8 md:py-10">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 pb-6">
        <div>
          <p className="text-sm text-[#8b949e]">DBViz Pro Dashboard</p>
          <h1 className="text-2xl font-semibold text-[#f0f6fc]">Schema Visualizer Workspace</h1>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline">{session.user.email}</Badge>
          <form action={logoutAction}>
            <Button variant="outline" type="submit">
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </form>
        </div>
      </div>

      {!hasPaidCookie ? (
        <div className="mx-auto grid w-full max-w-4xl gap-6 md:grid-cols-2">
          <Card className="border-[#2f81f7]/40 bg-[#121a24]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-[#79c0ff]" />
                Unlock the Visualizer
              </CardTitle>
              <CardDescription>
                The dashboard is protected by a purchase cookie. Complete checkout and verify your purchase email.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-[#c9d1d9]">
              <p className="rounded-md border border-[#30363d] bg-[#0d1117] px-3 py-2">
                Step 1: Complete checkout with Stripe.
              </p>
              <a href={process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK} target="_blank" rel="noreferrer" className="block">
                <Button className="w-full">Buy Access for $19/mo</Button>
              </a>
              <p className="rounded-md border border-[#30363d] bg-[#0d1117] px-3 py-2">
                Step 2: Enter the same purchase email in the verify form.
              </p>
              <p className="text-xs text-[#6e7681]">
                If webhook delivery is delayed, wait a few seconds and retry verification.
              </p>
              <Link href="/" className="text-[#79c0ff] underline-offset-4 hover:underline">
                Back to product overview
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#56d364]" />
                Verify Purchase
              </CardTitle>
              <CardDescription>
                This sets a secure dashboard cookie on your current browser after successful purchase lookup.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PurchaseUnlockForm />
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-7xl">
          <SchemaWorkspace sharedSchemaParam={sharedParam} />
        </div>
      )}
    </main>
  );
}
