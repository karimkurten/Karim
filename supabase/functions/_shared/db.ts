// Service-role Supabase client for Edge Functions. The service role key
// is a platform-injected secret (SUPABASE_SERVICE_ROLE_KEY); it never
// reaches the browser. All public reads go through the SECURITY DEFINER
// SQL functions (migration 3); writes happen only here, server-side.

import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";

let cached: SupabaseClient | null = null;

export function serviceClient(): SupabaseClient {
  if (cached) return cached;
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set");
  }
  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}

