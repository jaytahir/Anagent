import {
  getCategoryMap,
  getSupabaseAdmin,
  logIngestionRun,
  slugify,
  upsertTool,
  type IngestResult,
} from "@/lib/ingest/common";

// GitHub topics we poll for candidate agent tools, and the interface_type
// each implies. Extend this list as new conventions emerge (e.g. new MCP
// registry topic tags).
const TOPIC_RULES: { topic: string; interfaceType: "mcp" | "sdk" }[] = [
  { topic: "mcp-server", interfaceType: "mcp" },
  { topic: "model-context-protocol", interfaceType: "mcp" },
  { topic: "ai-agent-tool", interfaceType: "sdk" },
  { topic: "agent-tools", interfaceType: "sdk" },
  { topic: "llm-agent", interfaceType: "sdk" },
];

export interface GithubRepo {
  full_name: string;
  name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  stargazers_count: number;
  pushed_at: string;
  topics: string[];
}

export async function searchGithub(topic: string, perPage = 8): Promise<GithubRepo[]> {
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
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error(`GitHub search failed for topic "${topic}": ${res.status}`);
  }
  const json = await res.json();
  return json.items as GithubRepo[];
}

// Fetch a single repo by owner/name — used by sources (HN, Product Hunt)
// that surface a GitHub URL rather than a topic to search by.
export async function fetchGithubRepo(owner: string, repo: string): Promise<GithubRepo | null> {
  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
    headers: {
      Accept: "application/vnd.github+json",
      ...(process.env.GITHUB_TOKEN
        ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
        : {}),
    },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as GithubRepo;
}

export function githubTrustScore(repo: GithubRepo): number {
  // v1 heuristic per spec §04 — stars + recency. Refined in P3.
  const stars = Math.min(1, repo.stargazers_count / 5000);
  const daysSincePush = (Date.now() - new Date(repo.pushed_at).getTime()) / 86_400_000;
  const recency = Math.max(0, 1 - daysSincePush / 365);
  return Math.round((stars * 0.7 + recency * 0.3) * 100) / 100;
}

export async function ingestGithub(): Promise<IngestResult> {
  const admin = getSupabaseAdmin();
  const startedAt = new Date().toISOString();
  const result: IngestResult = { itemsFound: 0, itemsNew: 0, errors: [] };
  const categoryIdBySlug = await getCategoryMap(admin);

  for (const rule of TOPIC_RULES) {
    try {
      const repos = await searchGithub(rule.topic);
      result.itemsFound += repos.length;

      for (const repo of repos) {
        const { isNew, error } = await upsertTool(
          admin,
          {
            slug: slugify(repo.full_name),
            name: repo.name,
            tagline: repo.description?.slice(0, 140) ?? null,
            description: repo.description ?? null,
            interface_type: rule.interfaceType,
            repo_url: repo.html_url,
            homepage_url: repo.homepage || repo.html_url,
            pricing_model: "open_source",
            trust_score: githubTrustScore(repo),
            categoryText: `${repo.name} ${repo.description ?? ""} ${repo.topics.join(" ")}`,
          },
          "github",
          repo.html_url,
          repo,
          categoryIdBySlug
        );
        if (error) result.errors.push(error);
        else if (isNew) result.itemsNew++;
      }
    } catch (err) {
      result.errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  await logIngestionRun(admin, "github", startedAt, result);
  return result;
}
