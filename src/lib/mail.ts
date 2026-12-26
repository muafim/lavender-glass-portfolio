import { publicEmail } from "../content/contact-email";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { z } from "zod";
import { contactSchema, messageText, type Message } from "./contact";

const configSchema = z.object({
  provider: z.literal("resend"),
  key: z.string().regex(/^re_[a-zA-Z0-9_-]{16,}$/),
  from: z.email(),
  to: z.email(),
});
export function mailConfig(env: Record<string, string | undefined> = process.env) {
  if (env.CONTACT_TO !== publicEmail) return undefined;
  return configSchema.safeParse({
    provider: env.CONTACT_PROVIDER,
    key: env.RESEND_API_KEY,
    from: env.CONTACT_FROM,
    to: env.CONTACT_TO,
  }).data;
}

export async function deliver(data: Message, config: z.infer<typeof configSchema>, send = fetch) {
  // Stable across timeouts and concurrent retries. Never expose the input in a key or log.
  const fingerprint = createHmac("sha256", config.key)
    .update(JSON.stringify([config.from, config.to, data.name, data.email, data.subject, data.message]))
    .digest("hex");
  const result = await send("https://api.resend.com/emails", {
    method: "POST",
    redirect: "error",
    headers: {
      "Idempotency-Key": "portfolio/" + fingerprint,
      Authorization: "Bearer " + config.key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: config.from,
      to: [config.to],
      reply_to: data.email,
      subject: "Portfolio · " + (data.subject || "New message"),
      text: messageText(data),
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!result.ok || result.redirected) return false;
  return z.object({ id: z.uuid() }).safeParse(await result.json()).success;
}

export function limiter(max: number, windowMs: number) {
  const buckets = new Map<string, { count: number; until: number }>();
  return (key: string, now = Date.now()) => {
    for (const [k, value] of buckets) if (value.until <= now) buckets.delete(k);
    if (!buckets.has(key) && buckets.size >= 4096) return false;
    const bucket = buckets.get(key) ?? { count: 0, until: now + windowMs };
    buckets.set(key, bucket);
    return ++bucket.count <= max;
  };
}

const attempts = limiter(60, 60_000);
const allow = limiter(5, 60_000);
const maxBytes = 24000;
export async function handleContact(request: Request, config: ReturnType<typeof mailConfig>, send = fetch) {
  const fail = (status: number, error: string) =>
    Response.json({ error }, { status, headers: status === 429 ? { "Retry-After": "60" } : {} });
  const ip = process.env.TRUST_REAL_IP === "1" ? request.headers.get("x-real-ip") : null;
  const key = ip && isIP(ip) ? ip : "shared";
  if (!attempts(key)) return fail(429, "Too many requests. Try again in a minute.");
  const source = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  const expected = new URL(process.env.SITE_URL || request.url).origin;
  if ((site && site !== "same-origin") || (source !== null && source !== expected))
    return fail(403, "Cross-site request rejected.");
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415, "JSON required.");
  if (Number(request.headers.get("content-length")) > maxBytes) return fail(413, "Message too large.");
  const reader = request.body?.getReader();
  if (!reader) return fail(400, "Missing message.");
  const bytes = new Uint8Array(maxBytes);
  let size = 0;
  let body: unknown;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (size + value.length > maxBytes) {
        await reader.cancel();
        return fail(413, "Message too large.");
      }
      bytes.set(value, size);
      size += value.length;
    }
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size)));
  } catch {
    return fail(400, "Invalid request.");
  }
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) return fail(422, "Check your name, email address and message.");
  if (!config) return fail(503, "Delivery is unavailable. Please copy your draft instead.");
  if (!allow(key)) return fail(429, "Too many attempts. Try again in a minute.");
  try {
    if (await deliver(parsed.data, config, send)) return Response.json({ accepted: true });
  } catch {
    /* Keep provider details and message content out of responses and logs. */
  }
  return fail(502, "Delivery could not be confirmed. Your draft is still here.");
}
