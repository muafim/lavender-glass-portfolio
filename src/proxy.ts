import { NextResponse, type NextRequest } from "next/server";
import { backend, authOrigin } from "@/cms/backend";
import { serverClient } from "@/cms/ssr";

// Proxy refreshes cookies only. Pages, route handlers and RLS verify access independently.
export async function proxy(req: NextRequest) {
  if (backend() !== "supabase") return NextResponse.next();
  const origin = authOrigin(req.headers.get("host"));
  if (!origin) return new NextResponse(null, { status: 403 });
  let response = NextResponse.next({ request: req });
  const client = serverClient(
    () => req.cookies.getAll(),
    (changes, headers) => {
      for (const c of changes) req.cookies.set(c.name, c.value);
      const refreshed = NextResponse.next({ request: req });
      for (const cookie of response.cookies.getAll()) refreshed.cookies.set(cookie);
      for (const c of changes) refreshed.cookies.set(c.name, c.value, c.options);
      for (const [k, v] of Object.entries(headers)) refreshed.headers.set(k, v);
      response = refreshed;
    },
    origin.startsWith("https:"),
  );
  if (req.cookies.getAll().some((c) => c.name.startsWith("sb-"))) await client.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = { matcher: ["/admin/:path*", "/api/admin/:path*", "/auth/callback"] };
