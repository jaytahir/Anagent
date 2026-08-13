import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createAnagentMcpServer } from "@/lib/mcp/server";

// Anagent's MCP endpoint — stateless Streamable HTTP (no session ID, plain
// JSON responses rather than SSE) since every call here is a quick
// request/response registry lookup, not a long-running or streaming task.
// A fresh server+transport per invocation keeps this safe across Vercel's
// serverless instances, which don't share memory between requests.
async function handle(req: Request) {
  const server = createAnagentMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(req);
}

export async function POST(req: Request) {
  return handle(req);
}

export async function GET(req: Request) {
  return handle(req);
}

export async function DELETE(req: Request) {
  return handle(req);
}
