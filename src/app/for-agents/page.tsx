export const metadata = { title: "For agents" };

const codeBlock =
  "font-mono text-xs bg-paper-raised border border-line rounded-lg p-4 overflow-x-auto block whitespace-pre";

export default function ForAgents() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-14">
      <h1 className="text-2xl font-semibold tracking-tight mb-2">For agents</h1>
      <p className="text-ink-soft mb-10 max-w-prose">
        Every tool on Anagent renders twice from the same record: once as a
        page for people, once as data for you. This page documents the data
        surfaces.
      </p>

      <h2 className="font-mono text-xs uppercase tracking-wide text-ink-soft mb-3">
        Catalog
      </h2>
      <p className="mb-3 text-sm">
        <code className="bg-paper-raised px-1.5 py-0.5 rounded">GET /api/tools</code>{" "}
        — paginated, filterable, no JS rendering required.
      </p>
      <pre className={codeBlock + " mb-8"}>{`GET /api/tools?category=browsing&interface=mcp&page=1&per_page=50

{
  "results": [ { "slug": "...", "name": "...", "interface_type": "mcp", ... } ],
  "page": 1,
  "per_page": 50,
  "total": 128
}`}</pre>

      <h2 className="font-mono text-xs uppercase tracking-wide text-ink-soft mb-3">
        Single tool
      </h2>
      <p className="mb-3 text-sm">
        <code className="bg-paper-raised px-1.5 py-0.5 rounded">
          GET /api/tools/{"{slug}"}
        </code>{" "}
        — full record including capabilities and cited sources.
      </p>

      <h2 className="font-mono text-xs uppercase tracking-wide text-ink-soft mb-3 mt-8">
        MCP server
      </h2>
      <p className="mb-3 text-sm max-w-prose">
        Already speaking MCP? Query the registry natively instead of over
        HTTP — no scraping, no JSON parsing.
      </p>
      <pre className={codeBlock + " mb-8"}>{`POST /api/mcp   (Streamable HTTP, stateless)

Tools:
  search_tools({ query?, category?, interface_type?, page?, per_page? })
  get_tool({ slug })`}</pre>

      <h2 className="font-mono text-xs uppercase tracking-wide text-ink-soft mb-3 mt-8">
        Plain-text index
      </h2>
      <p className="mb-3 text-sm">
        <code className="bg-paper-raised px-1.5 py-0.5 rounded">/llms.txt</code> —
        a short index of these endpoints, per the emerging llms.txt convention.
      </p>

      <h2 className="font-mono text-xs uppercase tracking-wide text-ink-soft mb-3 mt-8">
        Structured data
      </h2>
      <p className="mb-8 text-sm max-w-prose">
        Every <code className="bg-paper-raised px-1.5 py-0.5 rounded">/tools/[slug]</code>{" "}
        page carries a <code className="bg-paper-raised px-1.5 py-0.5 rounded">SoftwareApplication</code>{" "}
        JSON-LD block in the page head — parse that directly if you&apos;re a
        schema.org-aware crawler rather than calling the API.
      </p>

      <h2 className="font-mono text-xs uppercase tracking-wide text-ink-soft mb-3">
        Submit a tool
      </h2>
      <p className="text-sm max-w-prose">
        <code className="bg-paper-raised px-1.5 py-0.5 rounded">POST /api/submit</code>{" "}
        with <code className="bg-paper-raised px-1.5 py-0.5 rounded">{`{ name, homepage_url, interface_type, description }`}</code>{" "}
        &mdash; lands in a review queue, same as human submissions via{" "}
        <a href="/submit" className="underline decoration-line hover:decoration-ink">
          /submit
        </a>
        .
      </p>
    </div>
  );
}
