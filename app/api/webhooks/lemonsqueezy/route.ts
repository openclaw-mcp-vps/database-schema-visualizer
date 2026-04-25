import { createHmac, timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import { markSubscriptionActive } from "@/lib/subscription";

export const runtime = "nodejs";

interface StripeEvent {
  type: string;
  data: {
    object?: {
      customer_email?: string | null;
      customer_details?: {
        email?: string | null;
      };
    };
  };
}

function secureCompareHex(first: string, second: string) {
  const firstBuffer = Buffer.from(first, "hex");
  const secondBuffer = Buffer.from(second, "hex");

  if (firstBuffer.length !== secondBuffer.length) {
    return false;
  }

  return timingSafeEqual(firstBuffer, secondBuffer);
}

function verifyStripeSignature(payload: string, signatureHeader: string, secret: string) {
  const entries = signatureHeader.split(",").map((part) => part.trim());
  const timestamp = entries.find((entry) => entry.startsWith("t="))?.slice(2);
  const signatures = entries.filter((entry) => entry.startsWith("v1=")).map((entry) => entry.slice(3));

  if (!timestamp || signatures.length === 0) {
    return false;
  }

  const signedPayload = `${timestamp}.${payload}`;
  const expected = createHmac("sha256", secret).update(signedPayload, "utf8").digest("hex");

  return signatures.some((signature) => secureCompareHex(signature, expected));
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const stripeSignature = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (webhookSecret) {
    if (!stripeSignature || !verifyStripeSignature(rawBody, stripeSignature, webhookSecret)) {
      return NextResponse.json({ ok: false, error: "Invalid Stripe signature." }, { status: 401 });
    }
  }

  let event: StripeEvent;
  try {
    event = JSON.parse(rawBody) as StripeEvent;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded" ||
    event.type === "payment_intent.succeeded"
  ) {
    const email = event.data.object?.customer_details?.email ?? event.data.object?.customer_email;

    if (email) {
      await markSubscriptionActive(email, "stripe");
      return NextResponse.json({ ok: true, received: true, email });
    }
  }

  return NextResponse.json({ ok: true, received: true, ignored: event.type });
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    message:
      "Stripe webhook endpoint is active. Configure Stripe to POST checkout.session.completed events to this URL.",
  });
}
