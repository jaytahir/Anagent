import { NextRequest, NextResponse } from "next/server";
import { ingestAll } from "@/lib/ingest";

// Vercel Hobby caps functions at 60s max duration — raise from the 10s
// default since a full multi-source ingestion pass needs the room.
export const maxDuration = 60;

// Wired to Vercel Cron (see vercel.json, once/day on the Hobby plan's
// cron limits). Vercel signs cron requests with this header automatically;
// set CRON_SECRET in the project env to match.
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (process.env.CRON_SECRET && auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const results = await ingestAll();
    return NextResponse.json({ ok: true, results });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
