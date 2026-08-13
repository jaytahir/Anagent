import {
  getCategoryMap,
  getSupabaseAdmin,
  logIngestionRun,
  slugify,
  upsertTool,
  type IngestResult,
} from "@/lib/ingest/common";

// The official MCP server registry (registry.modelcontextprotocol.io) —
// the highest-trust source we have, since listings are self-published by
// tool authors against a fixed schema rather than inferred from a repo.
const REGISTRY_BASE = "https://registry.modelcontextprotocol.io/v0/servers";
const PAGE_LIMIT = 25;

interface RegistryPackage {
  registryType: string;
  identifier: string;
  runtimeHint?: string;
}

interface RegistryRemote {
  type: string;
  url: string;
}

interface RegistryServer {
  name: string;
  title?: string;
  description: string;
  version: string;
  repository?: { url: string; source: string };
  packages?: RegistryPackage[];
  remotes?: RegistryRemote[];
}

interface RegistryEntry {
  server: RegistryServer;
  _meta?: {
    "io.modelcontextprotocol.registry/official"?: {
      status: string;
      isLatest: boolean;
    };
  };
}

async function fetchRegistryPage(): Promise<RegistryEntry[]> {
  const res = await fetch(`${REGISTRY_BASE}?limit=${PAGE_LIMIT}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`MCP registry fetch failed: ${res.status}`);
  const json = await res.json();
  return json.servers as RegistryEntry[];
}

function installHint(server: RegistryServer): string | null {
  const pkg = server.packages?.[0];
  if (pkg) {
    if (pkg.registryType === "npm") return `npx ${pkg.identifier}`;
    if (pkg.registryType === "pypi") return `pip install ${pkg.identifier}`;
    return `${pkg.registryType}: ${pkg.identifier}`;
  }
  if (server.remotes?.[0]) return `remote: ${server.remotes[0].url}`;
  return null;
}

export async function ingestMcpRegistry(): Promise<IngestResult> {
  const admin = getSupabaseAdmin();
  const startedAt = new Date().toISOString();
  const result: IngestResult = { itemsFound: 0, itemsNew: 0, errors: [] };
  const categoryIdBySlug = await getCategoryMap(admin);
  const seen = new Set<string>();

  try {
    const entries = await fetchRegistryPage();
    result.itemsFound = entries.length;

    for (const entry of entries) {
      const meta = entry._meta?.["io.modelcontextprotocol.registry/official"];
      if (meta && (meta.status !== "active" || meta.isLatest === false)) continue;

      const server = entry.server;
      if (seen.has(server.name)) continue;
      seen.add(server.name);

      const repoUrl = server.repository?.url ?? null;
      const remoteUrl = server.remotes?.[0]?.url ?? null;

      const { isNew, error } = await upsertTool(
        admin,
        {
          slug: slugify(server.name),
          name: server.title || server.name,
          tagline: server.description?.slice(0, 140) ?? null,
          description: server.description ?? null,
          interface_type: "mcp",
          repo_url: repoUrl,
          homepage_url: repoUrl || remoteUrl,
          install_url: installHint(server),
          pricing_model: repoUrl ? "open_source" : "unknown",
          // Self-published against a fixed schema with an active status —
          // a decent baseline trust signal even without stars/downloads.
          trust_score: 0.5 + (repoUrl ? 0.2 : 0) + (server.packages?.length ? 0.1 : 0),
          categoryText: `${server.name} ${server.description ?? ""}`,
        },
        "mcp_registry",
        repoUrl || remoteUrl || REGISTRY_BASE,
        entry,
        categoryIdBySlug
      );
      if (error) result.errors.push(error);
      else if (isNew) result.itemsNew++;
    }
  } catch (err) {
    result.errors.push(err instanceof Error ? err.message : String(err));
  }

  await logIngestionRun(admin, "mcp_registry", startedAt, result);
  return result;
}
