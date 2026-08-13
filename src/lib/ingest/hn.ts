import {
  getCategoryMap,
  getSupabaseAdmin,
  logIngestionRun,
  slugify,
  upsertTool,
  type IngestResult,
} from "@/lib/ingest/common";
import { fetchGithubRepo, githubTrustScore } from "@/lib/ingest/github";

// Show HN is noisy for structured data — a title and a link, nothing
// else — so we only turn a hit into a tool record when it links straight
// to a GitHub repo we can enrich with real metadata. Everything else is
// counted as "found" but skipped rather than guessed at.
const HN_QUERY = "MCP OR agent tool";

interface HnHit {
  title: string;
  url: string | null;
  objectID: string;
  created_at: string;
}

async function searchShowHn(): Promise<HnHit[]> {
  const res = await fetch(
    `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(
      HN_QUERY
    )}&tags=show_hn&hitsPerPage=15`,
    { cache: "no-store" }
  );
  if (!res.ok) throw new Error(`HN Algolia search failed: ${res.status}`);
  const json = await res.json();
  return json.hits as HnHit[];
}

function parseGithubUrl(url: string | null): { owner: string; repo: string } | null {
  if (!url) return null;
  const match = url.match(/github\.com\/([^/]+)\/([^/#?]+)/);
  if (!match) return null;
  return { owner: match[1], repo: match[2].replace(/\.git$/, "") };
}

export async function ingestHn(): Promise<IngestResult> {
  const admin = getSupabaseAdmin();
  const startedAt = new Date().toISOString();
  const result: IngestResult = { itemsFound: 0, itemsNew: 0, errors: [] };
  const categoryIdBySlug = await getCategoryMap(admin);

  try {
    const hits = await searchShowHn();
    result.itemsFound = hits.length;

    for (const hit of hits) {
      const parsed = parseGithubUrl(hit.url);
      if (!parsed) continue; // no reliable structured data to build a record from

      try {
        const repo = await fetchGithubRepo(parsed.owner, parsed.repo);
        if (!repo) continue;

        const { isNew, error } = await upsertTool(
          admin,
          {
            slug: slugify(repo.full_name),
            name: repo.name,
            tagline: (repo.description ?? hit.title).slice(0, 140),
            description: repo.description ?? hit.title,
            interface_type: /mcp/i.test(hit.title) ? "mcp" : "sdk",
            repo_url: repo.html_url,
            homepage_url: repo.homepage || repo.html_url,
            pricing_model: "open_source",
            trust_score: githubTrustScore(repo),
            categoryText: `${repo.name} ${hit.title} ${repo.description ?? ""} ${repo.topics.join(" ")}`,
          },
          "hn",
          `https://news.ycombinator.com/item?id=${hit.objectID}`,
          hit,
          categoryIdBySlug
        );
        if (error) result.errors.push(error);
        else if (isNew) result.itemsNew++;
      } catch (err) {
        result.errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  } catch (err) {
    result.errors.push(err instanceof Error ? err.message : String(err));
  }

  await logIngestionRun(admin, "hn", startedAt, result);
  return result;
}
