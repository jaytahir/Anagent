import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Article, Tool } from "@/lib/types";

export const revalidate = 300;

async function getArticle(slug: string) {
  const { data: article } = await supabase
    .from("articles")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .single();
  if (!article) return null;

  let tool: Tool | null = null;
  if (article.tool_id) {
    const { data } = await supabase.from("tools").select("*").eq("id", article.tool_id).single();
    tool = data as Tool | null;
  }
  return { article: article as Article, tool };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getArticle(slug);
  if (!result) notFound();
  const { article, tool } = result;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    ...(article.published_at ? { datePublished: article.published_at } : {}),
    ...(tool ? { about: { "@type": "SoftwareApplication", name: tool.name } } : {}),
  };

  return (
    <div className="max-w-2xl mx-auto px-6 py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Link href="/articles" className="font-mono text-xs text-ink-soft hover:text-ink">
        ← Articles
      </Link>
      <div className="font-mono text-[10px] uppercase tracking-wide text-amber bg-amber-soft inline-block px-2 py-0.5 rounded mt-4 mb-3">
        Auto-generated from public source data
      </div>
      <h1 className="text-2xl font-semibold tracking-tight mb-4">{article.title}</h1>
      {tool && (
        <p className="text-sm text-ink-soft mb-6">
          About{" "}
          <Link href={`/tools/${tool.slug}`} className="underline decoration-line hover:decoration-ink">
            {tool.name}
          </Link>
        </p>
      )}
      <div className="prose-sm leading-relaxed whitespace-pre-wrap">{article.body_md}</div>
    </div>
  );
}
