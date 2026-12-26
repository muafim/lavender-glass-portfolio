import { siteOrigin } from "../lib/site";
// Server-side selection. Hosted deployments require explicit Supabase settings.
export function backend(env: NodeJS.ProcessEnv = process.env) {
  const selected = env.CONTENT_BACKEND;
  if (selected === "supabase") return "supabase";
  if (env.VERCEL) throw Error("Hosted CMS requires CONTENT_BACKEND=supabase.");
  if (env.NODE_ENV === "development" && (!selected || selected === "sqlite")) return "sqlite";
  if (selected && selected !== "source") throw Error("Invalid content backend. SQLite is development-only.");
  return "source";
}
export function supabaseConfig(env: NodeJS.ProcessEnv = process.env) {
  const raw = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!raw || !key) throw Error("Missing Supabase project URL or publishable key.");
  const url = new URL(raw);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(loopback && !env.VERCEL && url.protocol === "http:")) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    (env.VERCEL && loopback)
  )
    throw Error("Invalid Supabase project URL.");
  if (!/^sb_publishable_[\w-]+$/.test(key)) {
    let anon = false;
    try {
      anon =
        key.split(".").length === 3 &&
        JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role === "anon";
    } catch {}
    if (!anon) throw Error("Use a publishable key or legacy anon key only.");
  }
  return { url: url.origin, key };
}
export function validateDeployment(env: NodeJS.ProcessEnv = process.env) {
  if (backend(env) !== "supabase") return;
  supabaseConfig(env);
  if (!env.VERCEL) return;
  const preview = env.VERCEL_ENV === "preview";
  const origin = preview
    ? env.AUTH_PREVIEW_ORIGIN || (env.VERCEL_URL ? "https://" + env.VERCEL_URL : undefined)
    : env.SITE_URL;
  if (!siteOrigin(origin)) throw Error("Set the HTTPS application origin for this environment.");
}
export function authOrigin(host: string | null, env: NodeJS.ProcessEnv = process.env) {
  if (!env.VERCEL && host && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return "http://" + host;
  const raw =
    env.VERCEL_ENV === "preview"
      ? env.AUTH_PREVIEW_ORIGIN || (env.VERCEL_URL ? "https://" + env.VERCEL_URL : undefined)
      : env.SITE_URL;
  const origin = siteOrigin(raw);
  if (origin && origin.host === host) return origin.origin;
}
