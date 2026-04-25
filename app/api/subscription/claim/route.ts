import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import {
  hasActiveSubscription,
  PAYWALL_COOKIE,
  PAYWALL_EMAIL_COOKIE,
  paywallCookieOptions,
} from "@/lib/subscription";

export const runtime = "nodejs";

const claimSchema = z.object({
  email: z.string().email(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ ok: false, error: "You must be signed in before claiming access." }, { status: 401 });
  }

  let payload: z.infer<typeof claimSchema>;
  try {
    payload = claimSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Provide a valid purchase email." }, { status: 400 });
  }

  const hasActive = await hasActiveSubscription(payload.email);
  if (!hasActive) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "No active purchase was found for that email yet. Confirm checkout completed and retry in a moment.",
      },
      { status: 404 },
    );
  }

  const response = NextResponse.json({
    ok: true,
    message: "Purchase verified. Dashboard access cookie is now active for this browser.",
  });

  response.cookies.set(PAYWALL_COOKIE, "1", paywallCookieOptions());
  response.cookies.set(PAYWALL_EMAIL_COOKIE, payload.email.trim().toLowerCase(), paywallCookieOptions());

  return response;
}
