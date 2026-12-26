// Interactive operator check for this portfolio's staging instance only.
// Credentials arrive through a private pipe. No browser traces or session files are written.
import { loadEnvConfig } from "@next/env";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { visitor } from "../src/cms/client";
import { supabaseConfig } from "../src/cms/backend";
import { administrator } from "../src/cms/administrators";
import { encode, isAdmin, SupabaseRepository } from "../src/cms/supabase";
import { dryRun, importPlan } from "./migration";
import { publicEmail } from "../src/content/contact-email";

let phase = "configuration";
const check = (ok: unknown) => {
  if (!ok) throw Error("check failed");
};
async function verify() {
  // The local destructive fixture cleanup is incompatible with the hosted writer.
  if (process.argv.includes("--publish-check")) {
    phase = "use test:writers for isolated publishing checks";
    throw Error("Local rehearsal only");
  }
  loadEnvConfig(process.cwd(), true);
  const target = "https://ytrsbbuezftkjtgsyokp.supabase.co";
  const settings = supabaseConfig();
  check(
    !process.env.VERCEL &&
      process.env.CONTENT_BACKEND === "supabase" &&
      !process.env.CMS_INSTANCE &&
      settings.url === target &&
      process.argv.includes("--target=" + target) &&
      !process.stdin.isTTY,
  );
  const person = administrator(process.env.CMS_MIGRATION_EMAIL);
  if (!person) throw Error("unknown administrator");
  const client = visitor();
  const remote = new SupabaseRepository(client);
  const publicRepo = new SupabaseRepository(visitor());
  phase = "staging project and sign-up configuration";
  const response = await fetch(target + "/auth/v1/settings", {
    headers: { apikey: settings.key },
    redirect: "error",
  });
  check(
    response.ok &&
      response.headers.get("sb-project-ref") === new URL(target).hostname.split(".")[0] &&
      (await response.json()).disable_signup === true,
  );
  phase = "SQLite backup and content validation";
  const plan = await dryRun(join(process.cwd(), ".cms"));
  check(
    plan.store.entries.length === 91 &&
      plan.store.media.length === 44 &&
      plan.store.entries.filter((e) => e.kind === "projects").length === 10 &&
      plan.store.entries.filter((e) => e.kind === "experience").length === 9 &&
      plan.store.entries.find((e) => e.kind === "contact")?.live?.fields.email === publicEmail,
  );
  phase = "sign-in";
  const password = readFileSync(0, "utf8").replace(/[\r\n]+$/, "");
  check(password.length > 0);
  const auth = await client.auth.signInWithPassword({ email: person.email, password });
  check(!auth.error && auth.data.session);
  try {
    phase = "verified administrator";
    const user = (await client.auth.getUser()).data.user;
    check(user?.email === person.email && user.email_confirmed_at && (await isAdmin(client)));
    phase = "session refresh";
    const refreshed = await client.auth.refreshSession();
    check(!refreshed.error && refreshed.data.user?.id === user?.id && (await isAdmin(client)));
    console.log("PASS verified administrator login and refresh");
    if (process.argv.includes("--import")) {
      phase = "import and checksum comparison";
      console.log("Import result", await importPlan(plan, remote, { existingObjectsOnly: true }));
    }
    phase = "compare all remote records and references";
    const store = await remote.load(true);
    const canonical = (s: typeof store) => JSON.parse(JSON.stringify(encode(s)));
    check(isDeepStrictEqual(canonical(store), canonical(plan.store)));
    const visible = await publicRepo.load();
    check(
      visible.entries.length === 91 &&
        visible.entries.find((e) => e.kind === "contact")?.live?.fields.email === publicEmail,
    );
    check(!JSON.stringify(visible).includes("nyambik132"));
    console.log("PASS source comparison, 91 public entries and 44 media relationships");
  } finally {
    const result = await client.auth.signOut({ scope: "local" });
    check(!result.error && !(await client.auth.getSession()).data.session);
    console.log("PASS local session sign-out");
  }
}
verify().catch(() => {
  console.error("Staging check stopped at " + phase + ". Review project state before retrying.");
  process.exitCode = 1;
});
