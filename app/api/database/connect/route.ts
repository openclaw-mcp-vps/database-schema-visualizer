import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { parseConnectionDetails, testDatabaseConnection } from "@/lib/database-adapters";
import { hasPaywallAccessCookie } from "@/lib/subscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const connectSchema = z.object({
  connectionString: z.string().min(8),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }

  if (!(await hasPaywallAccessCookie())) {
    return NextResponse.json({ ok: false, error: "Subscription access required." }, { status: 402 });
  }

  let payload: z.infer<typeof connectSchema>;
  try {
    payload = connectSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Provide a valid connection string." }, { status: 400 });
  }

  try {
    const health = await testDatabaseConnection(payload.connectionString);
    const details = parseConnectionDetails(payload.connectionString);

    return NextResponse.json({
      ok: true,
      message: health.message,
      databaseType: health.databaseType,
      databaseName: health.databaseName,
      host: details.host,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Connection failed.",
      },
      { status: 500 },
    );
  }
}
