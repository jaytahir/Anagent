import { getSupabaseAdmin } from "@/lib/supabase-admin";

// GitHub topics we poll for candidate agent tools, and the interface_type /
// category slug each implies. Extend this list as new conventions emerge
// (e.g. new MCP registry topic tags).
const TOPIC_RULES: { topic: string; interfaceType: string; categorySlug?: string }[] = [
  { topic: "mcp-server", interfaceType: "mcp" },
  { topic: "model-context-protocol", interfaceType: "mcp" },
  { topic: "ai-agent-tool", interfaceType: "sdk" },
  { topic: "agent-tools", interfaceType: "sdk" },
  { topic: "llm-agent", interfaceType: "sdk" },
];

// Lightweight keyword → category-slug map, applied to repo name/description/
// topics. Matches the taxonomy seeded in the p0_initial_schema migration.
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

interface GithubRepo {
  full_name: string;
  name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  stargazers_count: number;
  pushed_at: string;
  topics: string[];
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function searchGithub(topic: string, perPage = 20): Promise<GithubRepo[]> {
  const res = await fetch(
    `https://api.github.com/search/repositories?q=topic:${encodeURIComponent(
      topic
    )}&sort=stars&order=desc&per_page=${perPage}`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        ...(process.env.GITHUB_TOKEN
          ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
          : {}),
      },
      // GitHub API — not cached, ingestion runs fresh each time.
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error(`GitHub search failed for topic "${topic}": ${res.status}`);
  }
  const json = await res.json();
  return json.items as GithubRepo[];
}

function inferCategories(repo: GithubRepo): string[] {
  const haystack = `${repo.name} ${repo.description ?? ""} ${repo.topics.join(" ")}`;
  const matches = CATEGORY_KEYWORDS.filter(([re]) => re.test(haystack)).map(([, slug]) => slug);
  return matches.length ? Array.from(new Set(matches)) : ["other"];
}

function trustScore(repo: GithubRepo): number {
  // Simple v1 heuristic per spec §04 — stars + recency. Refined in P3.
  const stars = Math.min(1, repo.stargazers_count / 5000);
  const daysSincePush = (Date.now() - new Date(repo.pushed_at).getTime()) / 86_400_000;
  const recency = Math.max(0, 1 - daysSincePush / 365);
  return Math.round((stars * 0.7 + recency * 0.3) * 100) / 100;
}

export async function ingestGithub() {
  const admin = getSupabaseAdmin();
  const startedAt = new Date().toISOString();
  let itemsFound = 0;
  let itemsNew = 0;
  const errors: string[] = [];

  const { data: categories } = await admin.from("categories").select("id, slug");
  const categoryIdBySlug = new Map((categories ?? []).map((c) => [c.slug, c.id]));

  for (const rule of TOPIC_RULES) {
    try {
      const repos = await searchGithub(rule.topic);
      itemsFound += repos.length;

      for (const repo of repos) {
        const slug = slugify(repo.full_name);

        const { data: existing } = await admin
          .from("tools")
          .select("id")
          .eq("slug", slug)
          .maybeSingle();

        const toolRow = {
          slug,
          name: repo.name,
          tagline: repo.description?.slice(0, 140) ?? null,
          description: repo.description ?? null,
          interface_type: rule.interfaceType,
          repo_url: repo.html_url,
          homepage_url: repo.homepage || repo.html_url,
          pricing_model: "open_source",
          status: "active",
          trust_score: trustScore(repo),
          last_updated_at: new Date().toISOString(),
        };

        const { data: upserted, error: upsertError } = await admin
          .from("tools")
          .upsert(toolRow, { onConflict: "slug" })
          .select("id")
          .single();

        if (upsertError || !upserted) {
          errors.push(`${slug}: ${upsertError?.message}`);
          continue;
        }
        if (!existing) itemsNew++;

        await admin.from("tool_sources").insert({
          tool_id: upserted.id,
          source: "github",
          source_url: repo.html_url,
          raw_payload: repo,
        });

        const categorySlugs = inferCategories(repo);
        const categoryLinks = categorySlugs
          .map((slug) => categoryIdBySlug.get(slug))
          .filter((id): id is string => Boolean(id))
          .map((category_id) => ({ tool_id: upserted.id, category_id }));
        if (categoryLinks.length) {
          await admin.from("tool_categories").upsert(categoryLinks, {
            onConflict: "tool_id,category_id",
          });
        }
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  await admin.from("ingestion_runs").insert({
    source: "github",
    started_at: startedAt,
    finished_at: new Date().toISOString(),
    items_found: itemsFound,
    items_new: itemsNew,
    errors: errors.length ? errors : null,
  });

  return { itemsFound, itemsNew, errors };
}
