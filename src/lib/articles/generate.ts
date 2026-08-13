import Anthropic from "@anthropic-ai/sdk";
import type { Tool } from "@/lib/types";

interface SourceRow {
  source: string;
  source_url: string | null;
  raw_payload: unknown;
}

const ARTICLE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "A short, factual headline — no clickbait." },
    body_md: {
      type: "string",
      description:
        "150-250 words of Markdown: what the tool does, how to install/connect, when to reach for it, and a closing line citing the source(s).",
    },
  },
  required: ["title", "body_md"],
  additionalProperties: false,
} as const;

function getAnthropicClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set — required for article generation.");
  }
  return new Anthropic({ apiKey });
}

// Grounds the draft strictly in the cited tool_sources payloads — the model
// is given raw source data, not just the tool name, and instructed to
// invent nothing beyond what's there. See spec §05.
export async function generateArticle(
  tool: Tool,
  sources: SourceRow[]
): Promise<{ title: string; body_md: string }> {
  const client = getAnthropicClient();

  const sourceText = sources
    .map((s) => `--- Source: ${s.source} (${s.source_url ?? "n/a"}) ---\n${JSON.stringify(s.raw_payload).slice(0, 4000)}`)
    .join("\n\n");

  const response = await client.messages.create({
    model: "claude-opus-5",
    max_tokens: 1024,
    output_config: {
      // Content generation, not deep reasoning — low effort is the
      // documented starting point for this workload shape.
      effort: "low",
      format: { type: "json_schema", schema: ARTICLE_SCHEMA },
    },
    messages: [
      {
        role: "user",
        content: `You write short, factual coverage for Anagent, a directory of AI agent tools (MCP servers, APIs, CLIs, SDKs). Every article is disclosed to readers as "auto-generated from public source data" — so it must be strictly grounded in the source material below. Do not invent capabilities, pricing, or claims not present in the sources. If something isn't stated in the sources, leave it out rather than guessing.

Tool: ${tool.name} (${tool.interface_type})
Tagline: ${tool.tagline ?? "(none)"}
Homepage: ${tool.homepage_url ?? "(none)"}
Repo: ${tool.repo_url ?? "(none)"}

Cited sources (this is the only material you may draw facts from):
${sourceText || "(no source payloads available)"}

Write a short article: what the tool does, how to install or connect to it, and when a developer or agent would reach for it. End with one line naming the source(s) you drew from.`,
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new Error(`Article generation declined for ${tool.slug}`);
  }

  const block = response.content.find((b) => b.type === "text");
  if (!block || block.type !== "text") {
    throw new Error(`No text content returned for ${tool.slug}`);
  }

  const parsed = JSON.parse(block.text) as { title: string; body_md: string };
  return parsed;
}
