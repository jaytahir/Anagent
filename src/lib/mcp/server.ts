import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { supabase } from "@/lib/supabase";
import type { Category, Tool } from "@/lib/types";

// Anagent's own MCP server — the P3 "agent-native" surface from the spec:
// an agent already speaking MCP queries the registry directly via
// search_tools/get_tool instead of scraping HTTP. Same public data as
// /api/tools (anon key, RLS-scoped to active tools/published articles) —
// no elevated access here.

function textResult(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function errorResult(message: string) {
  return { content: [{ type: "text" as const, text: message }], isError: true };
}

export function createAnagentMcpServer(): McpServer {
  const server = new McpServer(
    { name: "anagent", version: "0.1.0" },
    {
      instructions:
        "Anagent is a registry of tools built for AI agents (MCP servers, APIs, CLIs, SDKs). Use search_tools to find candidates by keyword/category/interface, then get_tool for the full record — install method, capabilities, and cited sources.",
    }
  );

  server.registerTool(
    "search_tools",
    {
      title: "Search Anagent",
      description:
        "Search the Anagent tool registry. Filter by free-text query (matches name/tagline/description), category slug, and/or interface type. Returns active tools only, newest first.",
      inputSchema: {
        query: z.string().optional().describe("Free-text keyword search, e.g. 'browser automation'"),
        category: z.string().optional().describe("Category slug, e.g. 'browsing', 'memory', 'code-execution'"),
        interface_type: z
          .enum(["mcp", "api", "cli", "sdk", "plugin"])
          .optional()
          .describe("Restrict to one interface type"),
        page: z.number().int().min(1).optional().default(1),
        per_page: z.number().int().min(1).max(50).optional().default(20),
      },
    },
    async ({ query, category, interface_type, page = 1, per_page = 20 }) => {
      let q = supabase
        .from("tools")
        .select("*", { count: "exact" })
        .eq("status", "active")
        .order("first_seen_at", { ascending: false })
        .range((page - 1) * per_page, page * per_page - 1);

      if (interface_type) q = q.eq("interface_type", interface_type);
      if (query) {
        const like = `%${query}%`;
        q = q.or(`name.ilike.${like},tagline.ilike.${like},description.ilike.${like}`);
      }
      if (category) {
        const { data: catRows } = await supabase
          .from("tool_categories")
          .select("tool_id, categories!inner(slug)")
          .eq("categories.slug", category);
        const ids = (catRows ?? []).map((r) => r.tool_id);
        q = q.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
      }

      const { data, count, error } = await q;
      if (error) return errorResult(error.message);

      return textResult({ results: data as Tool[], page, per_page, total: count ?? 0 });
    }
  );

  server.registerTool(
    "get_tool",
    {
      title: "Get Anagent tool",
      description:
        "Fetch the full record for one tool by slug: description, install/connect method, capabilities, category tags, and every cited source (with source URLs) backing the record.",
      inputSchema: {
        slug: z.string().describe("The tool's slug, from search_tools results"),
      },
    },
    async ({ slug }) => {
      const { data: tool, error } = await supabase
        .from("tools")
        .select("*")
        .eq("slug", slug)
        .eq("status", "active")
        .single();

      if (error || !tool) return errorResult(`No active tool found with slug "${slug}"`);

      const [{ data: catRows }, { data: capRows }, { data: sourceRows }] = await Promise.all([
        supabase.from("tool_categories").select("categories(slug, name)").eq("tool_id", tool.id),
        supabase.from("tool_capabilities").select("capability, confidence").eq("tool_id", tool.id),
        supabase.from("tool_sources").select("source, source_url, fetched_at").eq("tool_id", tool.id),
      ]);

      return textResult({
        ...tool,
        categories: (catRows ?? []).map((r) => (r as unknown as { categories: Category }).categories),
        capabilities: capRows ?? [],
        sources: sourceRows ?? [],
      });
    }
  );

  return server;
}
