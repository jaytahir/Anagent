import { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

// Shared keyword -> category-slug map, applied to name/description/tags
// across every ingestion source. Matches the taxonomy seeded in the
// p0_initial_schema migration.
const CATEGORY_KEYWORDS: [RegExp, string][] = [
  [/browse|browser|web scrap|puppeteer|playwright/i, "browsing"],
  [/sandbox|code execution|code-exec|interpreter|repl/i, "code-execution"],
  [/memory|vector store|embedding|context window/i, "memory"],
  [/orchestrat|multi-agent|agent framework|workflow/i, "orchestration"],
  [/rag|retrieval|knowledge base|document store/i, "data-rag"],
  [/computer use|desktop control|gui automation|screenshot/i, "computer-use"],
  [/speech|voice|tts|text-to-speech|whisper/i, "voice"],
  [/search engine|web search/i, "search"],
  [/slack|email|gmail|discord|chat integration/i, "communication"],
  [/calendar|scheduling|reminder/i, "scheduling"],
  [/file system|storage|s3|google drive/i, "file-management"],
  [/image generation|diffusion|video generation/i, "image-generation"],
  [/payment|stripe|billing|commerce/i, "payments"],
  [/logging|tracing|observability|eval/i, "monitoring"],
  [/auth|credential|secret|sandbox security/i, "security"],
  [/ci\/cd|deploy|infra|terraform|kubernetes/i, "devops"],
  [/database|postgres|sql|vector db/i, "databases"],
];

export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function inferCategoriesFromText(text: string): string[] {
  const matches = CATEGORY_KEYWORDS.filter(([re]) => re.test(text)).map(([, slug]) => slug);
  return matches.length ? Array.from(new Set(matches)) : ["other"];
}

export async function getCategoryMap(admin: SupabaseClient) {
  const { data } = await admin.from("categories").select("id, slug");
  return new Map((data ?? []).map((c) => [c.slug, c.id as string]));
}

export interface IngestResult {
  itemsFound: number;
  itemsNew: number;
  errors: string[];
}

export interface ToolCandidate {
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  interface_type: "mcp" | "api" | "cli" | "sdk" | "plugin";
  repo_url: string | null;
  homepage_url: string | null;
  install_url?: string | null;
  pricing_model: "free" | "freemium" | "paid" | "open_source" | "unknown";
  trust_score: number;
  categoryText: string; // combined text used for category inference
}

// Upserts a normalized tool candidate + its source citation + category
// links. Shared by every ingestion module so the "one record, many
// sources" shape in the spec stays consistent.
export async function upsertTool(
  admin: SupabaseClient,
  candidate: ToolCandidate,
  source: "github" | "npm" | "pypi" | "mcp_registry" | "product_hunt" | "hn" | "manual",
  sourceUrl: string,
  rawPayload: unknown,
  categoryIdBySlug: Map<string, string>
): Promise<{ isNew: boolean; error?: string }> {
  const { data: existing } = await admin
    .from("tools")
    .select("id")
    .eq("slug", candidate.slug)
    .maybeSingle();

  const { data: upserted, error: upsertError } = await admin
    .from("tools")
    .upsert(
      {
        slug: candidate.slug,
        name: candidate.name,
        tagline: candidate.tagline,
        description: candidate.description,
        interface_type: candidate.interface_type,
        repo_url: candidate.repo_url,
        homepage_url: candidate.homepage_url,
        install_url: candidate.install_url ?? null,
        pricing_model: candidate.pricing_model,
        status: "active",
        trust_score: candidate.trust_score,
        last_updated_at: new Date().toISOString(),
      },
      { onConflict: "slug" }
    )
    .select("id")
    .single();

  if (upsertError || !upserted) {
    return { isNew: false, error: `${candidate.slug}: ${upsertError?.message}` };
  }

  await admin.from("tool_sources").insert({
    tool_id: upserted.id,
    source,
    source_url: sourceUrl,
    raw_payload: rawPayload as object,
  });

  const categoryLinks = inferCategoriesFromText(candidate.categoryText)
    .map((slug) => categoryIdBySlug.get(slug))
    .filter((id): id is string => Boolean(id))
    .map((category_id) => ({ tool_id: upserted.id, category_id }));

  if (categoryLinks.length) {
    await admin.from("tool_categories").upsert(categoryLinks, {
      onConflict: "tool_id,category_id",
    });
  }

  return { isNew: !existing };
}

export async function logIngestionRun(
  admin: SupabaseClient,
  source: string,
  startedAt: string,
  result: IngestResult
) {
  await admin.from("ingestion_runs").insert({
    source,
    started_at: startedAt,
    finished_at: new Date().toISOString(),
    items_found: result.itemsFound,
    items_new: result.itemsNew,
    errors: result.errors.length ? result.errors : null,
  });
}

export { getSupabaseAdmin };
