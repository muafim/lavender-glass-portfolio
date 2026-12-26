import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { supabaseConfig } from "./backend";
import { uncached } from "./client";
import type { Database } from "./database.types";

export const preference = "kw_persist";
export function options(secure: boolean, persist: boolean, opts: CookieOptions = {}): CookieOptions {
  const result = { ...opts, path: "/", httpOnly: true, sameSite: "lax" as const, secure };
  if (!persist && opts.maxAge !== 0) {
    delete result.maxAge;
    delete result.expires;
  }
  return result;
}
type Change = { name: string; value: string; options: CookieOptions };
export function serverClient(
  getAll: () => { name: string; value: string }[],
  setAll: (changes: Change[], headers: Record<string, string>) => void,
  secure: boolean,
  remember?: boolean,
) {
  const { url, key } = supabaseConfig();
  const persistent = remember ?? getAll().some((c) => c.name === preference && c.value === "1");
  return createServerClient<Database>(url, key, {
    global: { fetch: uncached },
    cookies: {
      getAll,
      setAll(changes, headers) {
        setAll(
          changes.map((c) => ({ ...c, options: options(secure, persistent, c.options) })),
          headers,
        );
      },
    },
  });
}
