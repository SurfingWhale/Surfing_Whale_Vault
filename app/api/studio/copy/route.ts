// app/api/studio/copy/route.ts
// The home page's words (app/lib/copy.ts). Same sign-in as every studio
// route, checked before the body is read; the same refusal as projects for
// anything that looks like a key.
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isUnlocked } from "@/app/lib/darkroomSession";
import { SetupError, dbConfigured } from "@/app/lib/db";
import { carriesSecret } from "@/app/lib/scrub";
import { COPY_FIELDS, getCopy, isCopyKey, saveCopy, type Copy } from "@/app/lib/copy";

export async function GET(): Promise<NextResponse> {
  if (!(await isUnlocked())) return NextResponse.json({ error: "Locked." }, { status: 401 });
  return NextResponse.json({ fields: COPY_FIELDS, values: await getCopy(), connected: dbConfigured() });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!(await isUnlocked())) return NextResponse.json({ error: "Locked." }, { status: 401 });
  if (!dbConfigured()) {
    return NextResponse.json({ error: "Supabase is not connected on this deployment." }, { status: 503 });
  }
  const body = await req.json().catch(() => null);
  const raw = body?.values;
  if (!raw || typeof raw !== "object") return NextResponse.json({ error: "Bad body." }, { status: 400 });

  const values: Copy = {};
  for (const [k, v] of Object.entries(raw)) if (isCopyKey(k)) values[k] = String(v ?? "");

  const leak = Object.entries(values).find(([, v]) => carriesSecret(v));
  if (leak) {
    const label = COPY_FIELDS.find((f) => f.key === leak[0]);
    return NextResponse.json(
      { error: `“${label?.group} — ${label?.label}” looks like it holds a key, a password or a private repo. Take it out to save.` },
      { status: 422 }
    );
  }

  try {
    await saveCopy(values);
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Copy save failed:", err instanceof Error ? err.message : err);
    if (err instanceof SetupError) return NextResponse.json({ error: err.message }, { status: 503 });
    return NextResponse.json({ error: "Unable to save. Try again in a moment." }, { status: 502 });
  }
}
