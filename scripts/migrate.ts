import { loadEnvConfig } from "@next/env";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { dryRun, importPlan } from "./migration";
import { supabaseConfig } from "../src/cms/backend";
import { visitor } from "../src/cms/client";
import { SupabaseRepository } from "../src/cms/supabase";
import { ensure, InputError } from "../src/cms/validation";
async function main() {
  if (process.env.VERCEL) throw Error("Operator CLI only");
  loadEnvConfig(process.cwd(), true);
  const instance = process.env.CMS_INSTANCE || "";
  ensure(/^[a-zA-Z0-9]*$/.test(instance), "Invalid local instance.");
  const args = process.argv.slice(2);
  const plan = await dryRun(
    join(process.cwd(), ".cms" + instance),
    args.filter((a) => a.startsWith("--public-pdf=")).map((a) => a.slice(13)),
  );
  console.log(
    "Validated",
    plan.store.entries.length,
    "records and",
    plan.bytes.size,
    "assets. Private backup and inventory in",
    plan.directory,
  );
  if (!args.includes("--apply") || args.includes("--dry-run"))
    return console.log("Dry run complete. No network calls.");
  const { url } = supabaseConfig();
  ensure(args.includes("--target=" + url), "Specify the exact configured --target origin.");
  ensure(!process.stdin.isTTY, "Provide the administrator password via protected standard input.");
  const password = readFileSync(0, "utf8").replace(/[\r\n]+$/, "");
  const email = process.env.CMS_MIGRATION_EMAIL;
  ensure(password && email, "Missing administrator login.");
  const client = visitor();
  const result = await client.auth.signInWithPassword({ email, password });
  ensure(!result.error, "Sign-in failed.");
  try {
    console.log(await importPlan(plan, new SupabaseRepository(client)));
  } finally {
    await client.auth.signOut({ scope: "local" });
  }
}
main().catch((err) => {
  console.error(
    err instanceof InputError || (err instanceof Error && err.message.startsWith("Upload failed for "))
      ? err.message
      : "Migration stopped. Check the settings and private backup. No credentials logged.",
  );
  process.exitCode = 1;
});
