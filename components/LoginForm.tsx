"use client";

import { useState } from "react";
import { Loader2, LogIn } from "lucide-react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function LoginForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/dashboard";

  const [email, setEmail] = useState("admin@dbvizpro.com");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsLoading(true);

    const response = await signIn("credentials", {
      email,
      password,
      redirect: false,
      callbackUrl: next,
    });

    setIsLoading(false);

    if (!response?.ok) {
      setError("Sign-in failed. Check DEMO_USER_EMAIL and DEMO_USER_PASSWORD credentials.");
      return;
    }

    window.location.href = response.url ?? next;
  }

  return (
    <Card className="w-full max-w-md border-[#30363d] bg-[#161b22]/95">
      <CardHeader>
        <CardTitle className="text-xl">Sign in to DBViz Pro</CardTitle>
        <CardDescription>
          Use your team credential to manage connections and generate private schema maps.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm text-[#c9d1d9]" htmlFor="email">
              Email
            </label>
            <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </div>
          <div className="space-y-2">
            <label className="text-sm text-[#c9d1d9]" htmlFor="password">
              Password
            </label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          <Button type="submit" disabled={isLoading} className="w-full">
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            Sign in
          </Button>
          {error ? (
            <p className="rounded-md border border-[#f85149]/30 bg-[#f85149]/10 px-3 py-2 text-sm text-[#ff7b72]">{error}</p>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
