// Never derive an indexable identity from an incoming Host or a preview alias.
export function siteOrigin(raw?: string): URL | undefined {
  if (!raw?.trim()) return undefined;
  const invalid = new Error("Set SITE_URL to the public HTTPS origin only.");
  if (!/^https:\/\/[^\s\\/?#@]+\/?$/i.test(raw)) throw invalid;
  let url: URL;
  try { url = new URL(raw); } catch { throw invalid; }
  if (!url.hostname.includes(".") || url.hostname.endsWith(".localhost") ||
      /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) throw invalid;
  return url;
}

export function allowIndexing(origin: URL | undefined, preview: boolean, environment?: string) {
  return Boolean(origin) && !preview && (!environment || environment === "production");
}
