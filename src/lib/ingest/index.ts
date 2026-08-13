import { ingestGithub } from "@/lib/ingest/github";
import { ingestNpm } from "@/lib/ingest/npm";
import { ingestMcpRegistry } from "@/lib/ingest/mcp-registry";
import { ingestHn } from "@/lib/ingest/hn";
import type { IngestResult } from "@/lib/ingest/common";

export { ingestGithub, ingestNpm, ingestMcpRegistry, ingestHn };

// Runs every source concurrently (each is independently try/caught and
// logs its own ingestion_runs row) so one slow or failing source doesn't
// block the others or blow the function's time budget. Vercel Hobby caps
// function duration at 60s (see maxDuration on the cron route) — per-source
// fetch sizes are kept modest (§04 of the spec) so a full run fits well
// inside that even running sequentially; concurrency is headroom on top.
export async function ingestAll(): Promise<Record<string, IngestResult | { error: string }>> {
  const [github, npm, mcpRegistry, hn] = await Promise.allSettled([
    ingestGithub(),
    ingestNpm(),
    ingestMcpRegistry(),
    ingestHn(),
  ]);

  const toResult = (r: PromiseSettledResult<IngestResult>) =>
    r.status === "fulfilled" ? r.value : { error: r.reason instanceof Error ? r.reason.message : String(r.reason) };

  return {
    github: toResult(github),
    npm: toResult(npm),
    mcp_registry: toResult(mcpRegistry),
    hn: toResult(hn),
  };
}
