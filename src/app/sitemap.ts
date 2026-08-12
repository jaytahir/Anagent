import type { MetadataRoute } from "next";
import { supabase } from "@/lib/supabase";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { data: tools } = await supabase
    .from("tools")
    .select("slug, last_updated_at")
    .eq("status", "active");

  const { data: articles } = await supabase
    .from("articles")
    .select("slug, published_at")
    .eq("status", "published");

  return [
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/browse`, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/articles`, changeFrequency: "daily", priority: 0.7 },
    ...((tools ?? []).map((t) => ({
      url: `${siteUrl}/tools/${t.slug}`,
      lastModified: t.last_updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }))),
    ...((articles ?? []).map((a) => ({
      url: `${siteUrl}/articles/${a.slug}`,
      lastModified: a.published_at ?? undefined,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    }))),
  ];
}
