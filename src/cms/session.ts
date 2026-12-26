import { administrator } from "./administrators";
import { cookies, headers } from "next/headers";
import { auth, cookieName, loopback, type Account } from "./auth";
import { authOrigin, backend } from "./backend";
import { local, repository } from "./repository";
import { SupabaseRepository, isAdmin } from "./supabase";
import { serverClient } from "./ssr";
import type { Client } from "./client";

export async function requestClient(writable = false, remember?: boolean) {
  const jar = await cookies();
  const origin = authOrigin((await headers()).get("host"));
  if (!origin) throw Error("Invalid application origin.");
  return serverClient(
    () => jar.getAll(),
    (changes) => {
      if (writable) for (const c of changes) jar.set(c.name, c.value, c.options);
    },
    origin.startsWith("https:"),
    remember,
  );
}
export async function verifiedAccount(client: Client): Promise<Account | undefined> {
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error || !user?.email || !(await isAdmin(client))) return;
  const identity = administrator(user.email);
  if (!identity) return;
  return { ...identity };
}
export async function session() {
  if (backend() === "supabase") {
    const client = await requestClient();
    const account = await verifiedAccount(client);
    if (account) return { account, client, repo: new SupabaseRepository(client) };
    return;
  }
  if (!local || !loopback((await headers()).get("host"))) return;
  const account = auth.verify((await cookies()).get(cookieName)?.value);
  if (account) return { account, client: undefined, repo: repository };
}
