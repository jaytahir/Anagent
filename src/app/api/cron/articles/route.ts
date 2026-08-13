import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, slugify } from "@/lib/ingest/common";
import { generateArticle } from "@/lib/articles/generate";
import type { Tool } from "@/lib/types";

export const maxDuration = 60;

// Picks tools that don't have a published article yet and drafts one for
// each, grounded in that tool's cited tool_sources. Auto-publishes per the
// spec's "fully automated" decision — every article still carries the
// "auto-generated" disclosure badge in the UI (see /tools/[slug]).
const BATCH_SIZE = 5;

export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (process.env.CRON_SECRET && auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  const results: { slug: string; status: string; error?: string }[] = [];

  try {
    const { data: articledToolIds } = await admin.from("articles").select("tool_id");
    const covered = new Set((articledToolIds ?? []).map((a) => a.tool_id).filter(Boolean));

    const { data: candidates } = await admin
      .from("tools")
      .select("*")
      .eq("status", "active")
      .order("trust_score", { ascending: false })
      .limit(50);

    const toWrite = (candidates ?? []).filter((t) => !covered.has(t.id)).slice(0, BATCH_SIZE) as Tool[];

    for (const tool of toWrite) {
      try {
        const { data: sources } = await admin
          .from("tool_sources")
          .select("source, source_url, raw_payload")
          .eq("tool_id", tool.id);

        const { title, body_md } = await generateArticle(tool, sources ?? []);

        const { error } = await admin.from("articles").insert({
          slug: `${slugify(tool.name)}-${Date.now().toString(36)}`,
          tool_id: tool.id,
          title,
          body_md,
          status: "published",
          generated_by: "claude-auto",
          published_at: new Date().toISOString(),
        });

        if (error) throw new Error(error.message);
        results.push({ slug: tool.slug, status: "published" });
      } catch (err) {
        results.push({
          slug: tool.slug,
          status: "error",
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, results });
}
