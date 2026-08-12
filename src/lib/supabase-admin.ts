import { createClient } from "@supabase/supabase-js";

// Server-only admin client — bypasses RLS with the service role key.
// Used exclusively by the ingestion cron route, never imported into
// anything that renders to the client. SUPABASE_SERVICE_ROLE_KEY is
// intentionally NOT prefixed with NEXT_PUBLIC_ so Next.js never bundles
// it client-side. Get the key from Supabase dashboard → Project Settings →
// API → service_role, and set it in .env.local / Vercel env — it is not
// retrievable through the MCP tools by design.
export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is not set — required for ingestion writes."
    );
  }
  return createClient(url, serviceKey, { auth: { persistSession: false } });
}
