import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const revalidate = 60;

// GET /api/tools?category=browsing&interface=mcp&page=1&per_page=50
// Canonical machine entry point to the catalog — see /for-agents for docs.
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const interfaceType = searchParams.get("interface");
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const perPage = Math.min(100, Math.max(1, Number(searchParams.get("per_page") ?? 50)));
  const from = (page - 1) * perPage;
  const to = from + perPage - 1;

  let query = supabase
    .from("tools")
    .select("*", { count: "exact" })
    .eq("status", "active")
    .order("first_seen_at", { ascending: false })
    .range(from, to);

  if (interfaceType) query = query.eq("interface_type", interfaceType);

  if (category) {
    const { data: catRows } = await supabase
      .from("tool_categories")
      .select("tool_id, categories!inner(slug)")
      .eq("categories.slug", category);
    const ids = (catRows ?? []).map((r) => r.tool_id);
    query = query.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  }

  const { data, count, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    {
      results: data,
      page,
      per_page: perPage,
      total: count ?? 0,
    },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      },
    }
  );
}
