import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseConfig } from "./backend";

export type Client = SupabaseClient<Database>;
export const uncached: typeof fetch = (input, init) => fetch(input, { ...init, cache: "no-store" });
// This client has no cookie access. Public data is always read with the anonymous role.
export function visitor() {
  const { url, key } = supabaseConfig();
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: uncached },
  });
}
