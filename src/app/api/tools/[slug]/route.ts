import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const revalidate = 60;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const { data: tool, error } = await supabase
    .from("tools")
    .select("*")
    .eq("slug", slug)
    .eq("status", "active")
    .single();

  if (error || !tool) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const [{ data: catRows }, { data: capRows }, { data: sourceRows }] =
    await Promise.all([
      supabase.from("tool_categories").select("categories(slug, name)").eq("tool_id", tool.id),
      supabase.from("tool_capabilities").select("capability, confidence").eq("tool_id", tool.id),
      supabase.from("tool_sources").select("source, source_url, fetched_at").eq("tool_id", tool.id),
    ]);

  return NextResponse.json(
    {
      ...tool,
      categories: (catRows ?? []).map((r) => (r as unknown as { categories: { slug: string; name: string } }).categories),
      capabilities: capRows ?? [],
      sources: sourceRows ?? [],
    },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      },
    }
  );
}
