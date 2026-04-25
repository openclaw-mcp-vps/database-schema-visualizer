import { cookies } from "next/headers";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const SUBSCRIPTIONS_FILE = path.join(process.cwd(), "data", "subscriptions.json");
export const PAYWALL_COOKIE = "dbviz_paid";
export const PAYWALL_EMAIL_COOKIE = "dbviz_paid_email";

export interface SubscriptionRecord {
  email: string;
  status: "active" | "inactive";
  source: "stripe" | "manual";
  lastPaymentAt: string;
}

async function ensureDataFile() {
  await mkdir(path.dirname(SUBSCRIPTIONS_FILE), { recursive: true });
  try {
    await readFile(SUBSCRIPTIONS_FILE, "utf8");
  } catch {
    await writeFile(SUBSCRIPTIONS_FILE, "[]\n", "utf8");
  }
}

async function readSubscriptions(): Promise<SubscriptionRecord[]> {
  await ensureDataFile();
  const content = await readFile(SUBSCRIPTIONS_FILE, "utf8");
  try {
    const parsed = JSON.parse(content) as SubscriptionRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeSubscriptions(subscriptions: SubscriptionRecord[]) {
  await ensureDataFile();
  await writeFile(SUBSCRIPTIONS_FILE, `${JSON.stringify(subscriptions, null, 2)}\n`, "utf8");
}

export async function markSubscriptionActive(email: string, source: SubscriptionRecord["source"]) {
  const normalizedEmail = email.trim().toLowerCase();
  const subscriptions = await readSubscriptions();
  const now = new Date().toISOString();

  const existing = subscriptions.find((record) => record.email === normalizedEmail);
  if (existing) {
    existing.status = "active";
    existing.source = source;
    existing.lastPaymentAt = now;
  } else {
    subscriptions.push({
      email: normalizedEmail,
      status: "active",
      source,
      lastPaymentAt: now,
    });
  }

  await writeSubscriptions(subscriptions);
}

export async function hasActiveSubscription(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const subscriptions = await readSubscriptions();
  return subscriptions.some((record) => record.email === normalizedEmail && record.status === "active");
}

export function paywallCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  };
}

export async function hasPaywallAccessCookie() {
  const cookieStore = await cookies();
  return cookieStore.get(PAYWALL_COOKIE)?.value === "1";
}

export async function getPaywallAccessEmail() {
  const cookieStore = await cookies();
  return cookieStore.get(PAYWALL_EMAIL_COOKIE)?.value;
}
