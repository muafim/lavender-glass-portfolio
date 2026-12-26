import { backend } from "@/cms/backend";
import { visitor } from "@/cms/client";
import { SupabaseRepository } from "@/cms/supabase";
import { local, repository } from "@/cms/repository";
import { session } from "@/cms/session";
import { uses } from "@/cms/model";
import sharp from "sharp";
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const missing = () => new Response(null, { status: 404 });
  const { id } = await params;
  if (!/^[\w-]+$/.test(id)) return missing();
  if (backend() === "supabase") {
    const key = id === "avatar" ? "studio" : id;
    let file = await new SupabaseRepository(visitor()).read(key);
    if (!file && id === "avatar")
      return new Response(null, { status: 307, headers: { Location: "/images/hero/karina-wahyu.png" } });
    if (!file) {
      const account = await session();
      if (account?.client) file = await new SupabaseRepository(account.client).read(key);
    }
    if (!file) return missing();
    return respond(
      file.type,
      id === "avatar" ? await sharp(file.body).resize(380).webp().toBuffer() : file.body,
    );
  }
  if (!local) return missing();
  const store = repository.load();
  const avatar = id === "avatar";
  const m = store.media.find((a) => a.id === (avatar ? "studio" : id) && a.src.startsWith("/api/media/"));
  if (!m && avatar)
    return new Response(null, { status: 307, headers: { Location: "/images/hero/karina-wahyu.png" } });
  if (!m) return missing();
  if (
    !avatar &&
    !store.entries.some(
      (e) => e.live && uses(e.kind, e.live, m.src) && (e.kind !== "contact" || e.live.fields.visible),
    ) &&
    !(await session())
  )
    return missing();
  const bytes = repository.read(m.id);
  if (!bytes) return missing();
  const body = avatar ? await sharp(bytes).resize(380).webp().toBuffer() : bytes;
  return respond(m.type, body);
}
function respond(type: string, body: Uint8Array) {
  const pdf = type === "application/pdf";
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Disposition": pdf ? 'attachment; filename="document.pdf"' : "inline",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}
