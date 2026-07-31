import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cached: SupabaseClient | null | undefined;

export function hasSupabase(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function getSupabase(): SupabaseClient | null {
  if (cached !== undefined) return cached;
  if (!hasSupabase()) {
    if (process.env.NODE_ENV === "production" && process.env.AREALE_DEMO_MODE !== "true") {
      throw new Error("Supabase is not configured.");
    }
    cached = null;
    return cached;
  }
  cached = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "X-Client-Info": "areale-server" } },
  });
  return cached;
}
