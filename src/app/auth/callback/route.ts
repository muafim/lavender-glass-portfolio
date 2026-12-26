import { NextResponse } from "next/server";
import { authOrigin, backend } from "@/cms/backend";
import { requestClient, verifiedAccount } from "@/cms/session";

export async function GET(request: Request) {
  if (backend() !== "supabase") return new Response(null, { status: 404 });
  const origin = authOrigin(request.headers.get("host"));
  if (!origin) return new Response(null, { status: 403 });
  const code = new URL(request.url).searchParams.get("code");
  const go = (path: string) =>
    NextResponse.redirect(origin + path, {
      status: 303,
      headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
    });
  if (code) {
    const client = await requestClient(true);
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) {
      if (await verifiedAccount(client)) return go("/admin/reset-password");
      await client.auth.signOut({ scope: "local" });
    }
  }
  return go("/admin/forgot-password?expired=1");
}
