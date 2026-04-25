import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { fetchDatabaseSchema } from "@/lib/database-adapters";
import { buildDatabaseSchema } from "@/lib/schema-parser";
import { hasPaywallAccessCookie } from "@/lib/subscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schemaRequest = z.object({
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

  let payload: z.infer<typeof schemaRequest>;
  try {
    payload = schemaRequest.parse(await request.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Provide a valid connection string." }, { status: 400 });
  }

  try {
    const rawSchema = await fetchDatabaseSchema(payload.connectionString);
    const schema = buildDatabaseSchema(rawSchema);

    return NextResponse.json({
      ok: true,
      schema,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Schema analysis failed.",
      },
      { status: 500 },
    );
  }
}
