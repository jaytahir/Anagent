import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { supabase } from "@/lib/supabase";
import type { Article, Category, Tool } from "@/lib/types";

export const revalidate = 300;

async function getTool(slug: string) {
  const { data: tool } = await supabase
    .from("tools")
    .select("*")
    .eq("slug", slug)
    .eq("status", "active")
    .single();

  if (!tool) return null;

  const [{ data: catRows }, { data: capRows }, { data: articleRows }] =
    await Promise.all([
      supabase
        .from("tool_categories")
        .select("categories(*)")
        .eq("tool_id", tool.id),
      supabase
        .from("tool_capabilities")
        .select("capability")
        .eq("tool_id", tool.id),
      supabase
        .from("articles")
        .select("*")
        .eq("tool_id", tool.id)
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .limit(1),
    ]);

  const categories = ((catRows as unknown as { categories: Category }[]) ?? []).map(
    (r) => r.categories
  );
  const capabilities = (capRows as { capability: string }[] | null)?.map(
    (r) => r.capability
  ) ?? [];
  const article = (articleRows as Article[] | null)?.[0] ?? null;

  return { tool: tool as Tool, categories, capabilities, article };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getTool(slug);
  if (!result) return {};
  const { tool } = result;
  return {
    title: tool.name,
    description: tool.tagline ?? tool.description ?? undefined,
  };
}

const pricingLabel: Record<string, string> = {
  free: "Free",
  freemium: "Freemium",
  paid: "Paid",
  open_source: "Open source",
  unknown: "Unknown",
};

export default async function ToolDetail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getTool(slug);
  if (!result) notFound();
  const { tool, categories, capabilities, article } = result;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: tool.name,
    description: tool.description ?? tool.tagline ?? undefined,
    applicationCategory: tool.interface_type,
    url: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/tools/${tool.slug}`,
    ...(tool.install_url ? { installUrl: tool.install_url } : {}),
    ...(tool.repo_url ? { codeRepository: tool.repo_url } : {}),
    ...(capabilities.length ? { featureList: capabilities } : {}),
    offers: {
      "@type": "Offer",
      price: tool.pricing_model === "free" || tool.pricing_model === "open_source" ? "0" : undefined,
      priceCurrency: "USD",
    },
    additionalProperty: {
      "@type": "PropertyValue",
      name: "trustScore",
      value: tool.trust_score,
    },
    dateModified: tool.last_updated_at,
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Link href="/browse" className="font-mono text-xs text-ink-soft hover:text-ink">
        ← Browse
      </Link>

      <div className="flex items-center gap-2 mt-4 mb-2 flex-wrap">
        <h1 className="text-3xl font-semibold tracking-tight">{tool.name}</h1>
        <span className="font-mono text-[10px] uppercase tracking-wide bg-accent-soft text-accent-ink px-2 py-0.5 rounded-full">
          {tool.interface_type}
        </span>
      </div>

      {tool.tagline && <p className="text-lg text-ink-soft mb-6">{tool.tagline}</p>}

      <div className="flex flex-wrap gap-2 mb-8">
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/browse?category=${c.slug}`}
            className="font-mono text-xs uppercase tracking-wide px-3 py-1.5 rounded-full border border-line text-ink-soft hover:border-ink"
          >
            {c.name}
          </Link>
        ))}
        <span className="font-mono text-xs uppercase tracking-wide px-3 py-1.5 rounded-full border border-line text-ink-soft">
          {pricingLabel[tool.pricing_model]}
        </span>
      </div>

      {tool.description && (
        <p className="text-ink mb-8 max-w-prose leading-relaxed">{tool.description}</p>
      )}

      <div className="grid sm:grid-cols-2 gap-3 mb-10">
        {tool.install_url && (
          <div className="border border-line rounded-lg p-4">
            <div className="font-mono text-[10px] uppercase tracking-wide text-ink-soft mb-1">
              Install
            </div>
            <code className="text-sm break-all">{tool.install_url}</code>
          </div>
        )}
        {tool.repo_url && (
          <a
            href={tool.repo_url}
            target="_blank"
            rel="noopener noreferrer"
            className="border border-line rounded-lg p-4 hover:border-ink transition-colors"
          >
            <div className="font-mono text-[10px] uppercase tracking-wide text-ink-soft mb-1">
              Source
            </div>
            <span className="text-sm break-all">{tool.repo_url}</span>
          </a>
        )}
      </div>

      {capabilities.length > 0 && (
        <div className="mb-10">
          <h2 className="font-mono text-xs uppercase tracking-wide text-ink-soft mb-3">
            Capabilities
          </h2>
          <div className="flex flex-wrap gap-2">
            {capabilities.map((cap) => (
              <span
                key={cap}
                className="font-mono text-xs bg-paper-raised border border-line px-2.5 py-1 rounded"
              >
                {cap}
              </span>
            ))}
          </div>
        </div>
      )}

      {article && (
        <div className="border-t border-line pt-8">
          <div className="font-mono text-[10px] uppercase tracking-wide text-amber bg-amber-soft inline-block px-2 py-0.5 rounded mb-3">
            Auto-generated from public source data
          </div>
          <h2 className="text-xl font-semibold mb-3">{article.title}</h2>
          <div className="prose-sm text-ink-soft leading-relaxed whitespace-pre-wrap">
            {article.body_md}
          </div>
        </div>
      )}
    </div>
  );
}
