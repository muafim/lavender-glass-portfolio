import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth, authenticate, cookieName, loopback } from "@/cms/auth";
import { local, repository, mutate, addAsset } from "@/cms/repository";
import { session } from "@/cms/session";
import { remoteAuth, AccessDenied } from "@/cms/remote-auth";
import { backend, authOrigin } from "@/cms/backend";
import { SupabaseRepository } from "@/cms/supabase";
import { assetBucket } from "@/cms/export";
import { ensure, InputError } from "@/cms/validation";
import { prepare } from "@/cms/upload";

export async function POST(req: NextRequest, { params }: { params: Promise<{ operation: string }> }) {
  const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
  const host = req.headers.get("host");
  const remote = backend() === "supabase";
  const origin = authOrigin(host);
  if (!remote && (!local || !loopback(host))) return fail("Local CMS unavailable.", 404);
  if (!origin || req.headers.get("origin") !== origin || req.headers.get("x-kw-cms") !== "1")
    return fail("Invalid request origin.", 403);
  const { operation } = await params;
  const raw = req.cookies.get(cookieName)?.value;
  const access = operation !== "auth" ? await session() : undefined;
  if (operation !== "auth" && !access) return fail("Session expired. Sign in again.", 401);
  try {
    const upload = operation === "upload";
    const size = Number(req.headers.get("content-length"));
    if (!size || size > (upload ? 11 * 1024 * 1024 : 512 * 1024)) return fail("Invalid request size.", 413);
    if (!req.headers.get("content-type")?.startsWith(upload ? "multipart/form-data" : "application/json"))
      return fail("Invalid request type.", 415);
    if (operation === "auth") {
      const body = await req.json();
      if (remote) return NextResponse.json({ ok: true, notice: await remoteAuth(body, origin) });
      const login = authenticate(body, raw);
      const res = NextResponse.json({ ok: true });
      if (login || ["logout", "revoke", "reset"].includes(body.action))
        res.cookies.set(cookieName, login?.value ?? "", {
          path: "/",
          sameSite: "strict",
          httpOnly: true,
          maxAge: login?.seconds ?? 0,
        });
      return res;
    }
    const cloud = access?.client ? new SupabaseRepository(access.client) : undefined;
    if (remote && !cloud) return fail("Session expired.", 401);
    const store = cloud ? await cloud.load(true) : repository.load();
    let notice: string | undefined;
    let id: string;
    if (upload) {
      const form = await req.formData();
      ensure(form.get("revision") === String(store.revision), "Reload the library and try again.");
      const file = form.get("file");
      if (remote && file instanceof File && file.size > 4194304)
        return fail("Choose a file of 4 MB or less.", 413);
      const { asset, body } = await prepare(form);
      if (remote && body.length > 4194304) return fail("The processed file exceeds 4 MB.", 413);
      if (!cloud) ensure(auth.verify(raw), "Session expired.");
      else asset.bucket = assetBucket(asset);
      id = asset.id;
      addAsset(store, asset, String(form.get("replace") || ""));
      if (cloud) {
        await cloud.put(asset, body);
        try {
          await cloud.save(store);
        } catch (err) {
          // RLS refuses cleanup if the database already committed despite a lost response.
          await cloud.remove(asset).catch(() => false);
          throw err;
        }
      } else
        repository.save(store, { id, body }, undefined, {
          actor: access!.account.email,
          action: form.get("replace") ? "replace" : "upload",
          target: id,
        });
    } else if (operation === "content") {
      const body = await req.json();
      const removed = body.action === "remove" ? store.media.find((m) => m.id === body.id) : undefined;
      id = mutate(store, body);
      if (cloud) {
        const edit = ["draft", "publish", "archive", "duplicate"].includes(body.action)
          ? { id, action: body.action, order: ["draft", "publish"].includes(body.action) ? body.data.order : undefined }
          : undefined;
        await cloud.save(store, false, edit);
        if (removed && !(await cloud.remove(removed).catch(() => false)))
          notice = "Removed from the library. Storage cleanup needs review.";
      } else
        repository.save(store, undefined, removed?.id, {
          actor: access!.account.email,
          action: body.action,
          target: id,
        });
    } else return fail("Unknown operation.", 404);
    revalidatePath("/", "layout");
    return NextResponse.json({ store, id, notice });
  } catch (e) {
    if (e instanceof AccessDenied) return fail("Administrator access is required.", 403);
    if (e instanceof InputError) return fail(e.message, 422);
    if (e instanceof ZodError || e instanceof SyntaxError)
      return fail("Check the submitted fields and try again.", 400);
    return fail("Unable to save changes. Check your connection and retry.", 500);
  }
}
