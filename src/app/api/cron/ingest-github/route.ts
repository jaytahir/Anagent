import { NextRequest, NextResponse } from "next/server";
import { ingestGithub } from "@/lib/ingest/github";

// Wired to Vercel Cron (see vercel.json). Vercel signs cron requests with
// this header automatically; set CRON_SECRET in the project env to match.
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (process.env.CRON_SECRET && auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const result = await ingestGithub();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
