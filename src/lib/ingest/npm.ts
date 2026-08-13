import {
  getCategoryMap,
  getSupabaseAdmin,
  logIngestionRun,
  slugify,
  upsertTool,
  type IngestResult,
} from "@/lib/ingest/common";

// npm search keywords we poll for candidate agent tools/SDKs. npm's
// registry search ranks by a blend of quality/popularity/maintenance,
// which is a reasonable trust proxy on its own (folded into trustScore).
const SEARCH_TERMS = ["mcp-server", "model-context-protocol", "ai-agent-tool"];

interface NpmSearchObject {
  package: {
    name: string;
    version: string;
    description: string | null;
    keywords?: string[];
    date: string;
    links: { npm: string; homepage?: string; repository?: string };
  };
  score: {
    final: number;
    detail: { popularity: number; quality: number; maintenance: number };
  };
}

async function searchNpm(term: string, size = 8): Promise<NpmSearchObject[]> {
  const res = await fetch(
    `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(term)}&size=${size}`,
    { cache: "no-store" }
  );
  if (!res.ok) throw new Error(`npm search failed for "${term}": ${res.status}`);
  const json = await res.json();
  return json.objects as NpmSearchObject[];
}

function normalizeRepoUrl(repo?: string): string | null {
  if (!repo) return null;
  let url = repo.replace(/^git\+/, "").replace(/\.git$/, "");
  // git+ssh://git@github.com/owner/repo -> https://github.com/owner/repo
  const sshMatch = url.match(/^(?:git\+)?ssh:\/\/git@([^/]+)\/(.+)$/);
  if (sshMatch) return `https://${sshMatch[1]}/${sshMatch[2]}`;
  url = url.replace(/^git:\/\//, "https://");
  return url;
}

export async function ingestNpm(): Promise<IngestResult> {
  const admin = getSupabaseAdmin();
  const startedAt = new Date().toISOString();
  const result: IngestResult = { itemsFound: 0, itemsNew: 0, errors: [] };
  const categoryIdBySlug = await getCategoryMap(admin);
  const seen = new Set<string>();

  for (const term of SEARCH_TERMS) {
    try {
      const objects = await searchNpm(term);
      result.itemsFound += objects.length;

      for (const obj of objects) {
        const pkg = obj.package;
        if (seen.has(pkg.name)) continue;
        seen.add(pkg.name);

        const { isNew, error } = await upsertTool(
          admin,
          {
            slug: slugify(pkg.name),
            name: pkg.name,
            tagline: pkg.description?.slice(0, 140) ?? null,
            description: pkg.description ?? null,
            interface_type: "sdk",
            repo_url: normalizeRepoUrl(pkg.links.repository),
            homepage_url: pkg.links.homepage || pkg.links.npm,
            install_url: `npm install ${pkg.name}`,
            pricing_model: "open_source",
            trust_score: Math.round(obj.score.final * 100) / 100,
            categoryText: `${pkg.name} ${pkg.description ?? ""} ${(pkg.keywords ?? []).join(" ")}`,
          },
          "npm",
          pkg.links.npm,
          obj,
          categoryIdBySlug
        );
        if (error) result.errors.push(error);
        else if (isNew) result.itemsNew++;
      }
    } catch (err) {
      result.errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  await logIngestionRun(admin, "npm", startedAt, result);
  return result;
}
