import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Category, Tool } from "@/lib/types";

export const revalidate = 300;

async function getCategories(): Promise<Category[]> {
  const { data } = await supabase.from("categories").select("*").order("name");
  return (data as Category[]) ?? [];
}

async function getTools(categorySlug?: string): Promise<Tool[]> {
  if (categorySlug) {
    const { data } = await supabase
      .from("tool_categories")
      .select("tools(*), categories!inner(slug)")
      .eq("categories.slug", categorySlug);
    return ((data as unknown as { tools: Tool }[]) ?? [])
      .map((row) => row.tools)
      .filter((t) => t && t.status === "active");
  }
  const { data } = await supabase
    .from("tools")
    .select("*")
    .eq("status", "active")
    .order("name");
  return (data as Tool[]) ?? [];
}

export default async function Browse({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  const [categories, tools] = await Promise.all([
    getCategories(),
    getTools(category),
  ]);

  return (
    <div className="max-w-4xl mx-auto px-6 py-14">
      <h1 className="text-2xl font-semibold tracking-tight mb-2">Browse</h1>
      <p className="text-ink-soft mb-8">{tools.length} active tools.</p>

      <div className="flex flex-wrap gap-2 mb-8">
        <Link
          href="/browse"
          className={`font-mono text-xs uppercase tracking-wide px-3 py-1.5 rounded-full border ${
            !category
              ? "bg-ink text-paper border-ink"
              : "border-line text-ink-soft hover:border-ink"
          }`}
        >
          All
        </Link>
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/browse?category=${c.slug}`}
            className={`font-mono text-xs uppercase tracking-wide px-3 py-1.5 rounded-full border ${
              category === c.slug
                ? "bg-ink text-paper border-ink"
                : "border-line text-ink-soft hover:border-ink"
            }`}
          >
            {c.name}
          </Link>
        ))}
      </div>

      {tools.length === 0 ? (
        <div className="border border-line rounded-lg p-8 text-center text-ink-soft text-sm">
          No tools in this category yet.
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
                  <span className="font-medium">{tool.name}</span>
                  {tool.tagline && (
                    <p className="text-sm text-ink-soft mt-1 max-w-lg">
                      {tool.tagline}
                    </p>
                  )}
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wide text-ink-soft whitespace-nowrap pt-1">
                  {tool.pricing_model}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
