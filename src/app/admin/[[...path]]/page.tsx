import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { headers } from "next/headers";
import { authOrigin, backend } from "@/cms/backend";
import { session } from "@/cms/session";
import { loopback } from "@/cms/auth";
import { kinds, single, type Kind } from "@/cms/model";
import { Access } from "@/components/admin/Access";
import { Workspace } from "@/components/admin/Workspace";
import "@/components/admin/admin.css";

export const metadata = { title: "Karina Wahyu · Portfolio CMS", robots: { index: false, follow: false } };
export default async function Admin({ params }: { params: Promise<{ path?: string[] }> }) {
  const host = (await headers()).get("host");
  const remote = backend() === "supabase";
  if (backend() === "source" || !(remote ? authOrigin(host) : loopback(host))) notFound();
  const { path = [] } = await params;
  const [area = "dashboard", id, mode] = path;
  const access = await session();
  if (path.length === 1 && ["login", "forgot-password", "reset-password"].includes(area)) {
    if (access && area === "login") redirect("/admin");
    if (remote && area === "reset-password" && !access) redirect("/admin/forgot-password?expired=1");
    return <Access area={area} remote={remote} />;
  }
  if (!access) redirect("/admin/login");
  const { account, repo } = access;
  const store = await repo.load(true);
  if (remote && !store.entries.length && area !== "account")
    return (
      <main className="cms auth">
        <section className="panel">
          <h1>Content import required</h1>
          <p>Administrator access is active. Complete the first content import before opening the editor.</p>
          <Link prefetch={false} href="/admin/account">
            Account settings
          </Link>
        </section>
      </main>
    );
  if (kinds.includes(area as Kind)) {
    if (
      path.length > 1 &&
      (single(area as Kind) ||
        !(
          (path.length === 2 && id === "new") ||
          (path.length === 3 && mode === "edit" && store.entries.some((e) => e.id === id && e.kind === area))
        ))
    )
      notFound();
  } else if (!["dashboard", "account", "media", "preview"].includes(area) || path.length > 1) notFound();
  return (
    <Workspace remote={remote} key={path.join("/")} initial={store} area={area} id={id} account={account} />
  );
}
