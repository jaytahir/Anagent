import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Article } from "@/lib/types";

export const revalidate = 300;
export const metadata = { title: "Articles" };

async function getArticles(): Promise<Article[]> {
  const { data } = await supabase
    .from("articles")
    .select("*")
    .eq("status", "published")
    .order("published_at", { ascending: false });
  return (data as Article[]) ?? [];
}

export default async function Articles() {
  const articles = await getArticles();

  return (
    <div className="max-w-3xl mx-auto px-6 py-14">
      <h1 className="text-2xl font-semibold tracking-tight mb-2">Articles</h1>
      <p className="text-ink-soft mb-8">
        Auto-generated coverage of new and updated tools, grounded in cited
        source data. Automated article generation ships in P2 — see the{" "}
        <Link href="/for-agents" className="underline decoration-line hover:decoration-ink">
          spec
        </Link>
        .
      </p>

      {articles.length === 0 ? (
        <div className="border border-line rounded-lg p-8 text-center text-ink-soft text-sm">
          No articles published yet.
        </div>
      ) : (
        <ul className="divide-y divide-line border border-line rounded-lg overflow-hidden">
          {articles.map((a) => (
            <li key={a.id}>
              <Link href={`/articles/${a.slug}`} className="block px-5 py-4 hover:bg-paper-raised">
                <span className="font-medium">{a.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
