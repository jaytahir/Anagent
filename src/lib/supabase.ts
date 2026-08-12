import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Server-side (SSR) read client. All public pages read through the anon key,
// which is scoped by RLS to active tools / published articles only —
// see the p0_initial_schema migration.
export const supabase = createClient(url, anonKey, {
  auth: { persistSession: false },
});
