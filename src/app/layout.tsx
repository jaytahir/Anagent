import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Anagent — tools for AI agents",
    template: "%s · Anagent",
  },
  description:
    "A registry of tools built for AI agents — MCP servers, APIs, CLIs, and SDKs — browsable by people and queryable by agents.",
  alternates: {
    types: {
      "application/json": "/api/tools",
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased min-h-screen flex flex-col">
        <header className="border-b border-line">
          <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-accent" />
              <span className="font-semibold tracking-tight">anagent</span>
            </Link>
            <nav className="flex items-center gap-6 text-sm font-mono uppercase tracking-wide text-ink-soft">
              <Link href="/browse" className="hover:text-ink">
                Browse
              </Link>
              <Link href="/submit" className="hover:text-ink">
                Submit
              </Link>
              <Link href="/for-agents" className="hover:text-ink">
                For agents
              </Link>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-line">
          <div className="max-w-4xl mx-auto px-6 py-8 text-xs font-mono text-ink-soft flex flex-wrap gap-x-6 gap-y-2">
            <span>Anagent</span>
            <Link href="/api/tools" className="hover:text-ink">
              /api/tools
            </Link>
            <Link href="/llms.txt" className="hover:text-ink">
              /llms.txt
            </Link>
            <Link href="/sitemap.xml" className="hover:text-ink">
              /sitemap.xml
            </Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
