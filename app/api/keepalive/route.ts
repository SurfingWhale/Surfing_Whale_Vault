// app/api/keepalive/route.ts
// A free Supabase project pauses after a week without a query, and a paused
// project is an empty /writing, /photo and project list — which is how the
// site was found in December 2026. Vercel calls this once a day (vercel.json
// → crons), and one tiny select is enough to count as activity.
//
// It reads a count, returns nothing from the database, and writes nothing.
// When CRON_SECRET is set in Vercel, Vercel sends it and anyone else is
// refused; without it the route is open, which costs one head-only query.
import { NextRequest, NextResponse } from "next/server";
import { dbConfigured, table } from "@/app/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  }
  if (!dbConfigured()) return NextResponse.json({ ok: false, reason: "not configured" }, { status: 503 });
  const { error } = await table("surfingwhale_posts").select("id", { count: "exact", head: true });
  if (error) {
    console.error("Keepalive failed:", error.message);
    return NextResponse.json({ ok: false }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
