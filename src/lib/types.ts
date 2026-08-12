export type InterfaceType = "mcp" | "api" | "cli" | "sdk" | "plugin";
export type PricingModel = "free" | "freemium" | "paid" | "open_source" | "unknown";
export type ToolStatus = "active" | "deprecated" | "pending_review";

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string | null;
}

export interface Tool {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  interface_type: InterfaceType;
  install_url: string | null;
  repo_url: string | null;
  homepage_url: string | null;
  pricing_model: PricingModel;
  auth_type: string | null;
  status: ToolStatus;
  trust_score: number;
  first_seen_at: string;
  last_updated_at: string;
  categories?: Category[];
}

export interface Article {
  id: string;
  slug: string;
  tool_id: string | null;
  title: string;
  body_md: string | null;
  status: "draft" | "published";
  generated_by: string | null;
  published_at: string | null;
}
