import { NextResponse } from "next/server";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export async function GET() {
  const body = `# Anagent

> A registry of tools built for AI agents — MCP servers, APIs, CLIs,
> and SDKs — kept current by automated ingestion from GitHub, package
> registries, MCP registries, Product Hunt, and Hacker News.

## Query
- Full catalog (JSON, paginated, filterable by category/interface): ${siteUrl}/api/tools
- Single tool by slug: ${siteUrl}/api/tools/{slug}
- Query params: category=<slug>, interface=<mcp|api|cli|sdk|plugin>, page, per_page

## MCP server
- ${siteUrl}/api/mcp — Streamable HTTP, stateless. Tools: search_tools, get_tool.

## Docs
- Human + agent docs: ${siteUrl}/for-agents
- Submit a tool: POST ${siteUrl}/api/submit

## Notes
- Every tool record cites its source(s) — see the \`sources\` field on
  /api/tools/{slug}.
- Articles are auto-generated from cited source data and disclosed as such.
`;

  return new NextResponse(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
