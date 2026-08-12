import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Tool } from "@/lib/types";

export const revalidate = 300; // ISR: refresh every 5 minutes as ingestion adds tools

async function getTools(): Promise<Tool[]> {
  const { data, error } = await supabase
    .from("tools")
    .select("*")
    .eq("status", "active")
    .order("first_seen_at", { ascending: false })
    .limit(30);

  if (error) {
    console.error(error);
    return [];
  }
  return data as Tool[];
}

const interfaceLabel: Record<string, string> = {
  mcp: "MCP server",
  api: "API",
  cli: "CLI",
  sdk: "SDK",
  plugin: "Plugin",
};

export default async function Home() {
  const tools = await getTools();

  return (
    <div className="max-w-4xl mx-auto px-6 py-14">
      <p className="font-mono text-xs uppercase tracking-wide text-accent-ink mb-3">
        The registry of agent tools
      </p>
      <h1 className="text-4xl font-semibold tracking-tight mb-4 max-w-xl text-balance">
        Everything an agent can call, in one place.
      </h1>
      <p className="text-ink-soft max-w-xl mb-10">
        MCP servers, APIs, CLIs, and SDKs — browsable for people, and
        readable directly by agents via{" "}
        <Link href="/for-agents" className="underline decoration-line hover:decoration-ink">
          /api/tools
        </Link>
        .
      </p>

      <div className="flex items-center justify-between mb-4">
        <h2 className="font-mono text-xs uppercase tracking-wide text-ink-soft">
          Newest
        </h2>
        <Link href="/browse" className="text-sm font-mono text-accent-ink hover:underline">
          Browse all →
        </Link>
      </div>

      {tools.length === 0 ? (
        <div className="border border-line rounded-lg p-8 text-center text-ink-soft text-sm">
          No tools ingested yet. The catalog fills in as the ingestion
          pipeline runs — see <code className="bg-paper-raised px-1.5 py-0.5 rounded">/for-agents</code> for the API shape in the meantime.
        </div>
      ) : (
        <ul className="divide-y divide-line border border-line rounded-lg overflow-hidden">
          {tools.map((tool) => (
            <li key={tool.id}>
              <Link
                href={`/tools/${tool.slug}`}
                className="flex items-start justify-between gap-4 px-5 py-4 hover:bg-paper-raised transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{tool.name}</span>
                    <span className="font-mono text-[10px] uppercase tracking-wide bg-accent-soft text-accent-ink px-2 py-0.5 rounded-full">
                      {interfaceLabel[tool.interface_type] ?? tool.interface_type}
                    </span>
                  </div>
                  {tool.tagline && (
                    <p className="text-sm text-ink-soft mt-1 max-w-lg">
                      {tool.tagline}
                    </p>
                  )}
                </div>
                <span className="font-mono text-xs text-ink-soft whitespace-nowrap pt-1">
                  {new Date(tool.first_seen_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
