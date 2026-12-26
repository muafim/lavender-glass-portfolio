import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadEnvConfig } from "@next/env";

async function main() {
  if (process.env.VERCEL || process.env.NODE_ENV === "production") throw Error("Local development only");
  Object.assign(process.env, { NODE_ENV: "development", CONTENT_BACKEND: "sqlite" });
  loadEnvConfig(process.cwd(), true);
  const { repository, folder } = await import("../src/cms/repository");
  const { setup, issueCode } = await import("../src/cms/auth");
  const store = repository.load();
  switch (process.argv[2]) {
    case "setup": {
      const pass = randomBytes(21).toString("base64url") + "aA2!";
      const email = process.argv[3] || "nyambik132@gmail.com";
      if (setup(email, pass))
        console.log("Save these private local credentials in a password manager.\n" + email + "\n" + pass);
      else console.log("Already configured. Use Forgot Password to reset access.");
      break;
    }
    case "recovery":
      console.log(
        "Private single-use recovery code\n" + issueCode(process.argv[3] || "nyambik132@gmail.com"),
      );
      break;
    case "export": {
      const { migrationRows } = await import("../src/cms/export");
      const rows = migrationRows(store);
      const path = join(folder(), "export-" + Date.now());
      mkdirSync(path, { mode: 0o700 });
      for (const a of store.media)
        if (a.src.startsWith("/api/media/"))
          writeFileSync(join(path, a.id), repository.read(a.id)!, { mode: 0o600 });
      writeFileSync(join(path, "content.json"), JSON.stringify(store, null, 2), { mode: 0o600 });
      writeFileSync(join(path, "supabase.json"), JSON.stringify(rows, null, 2), { mode: 0o600 });
      console.log("Private content export saved in", path);
      break;
    }
    default:
      console.log(store.entries.length, "records available. Existing edits preserved.");
  }
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : "CMS command failed");
  process.exitCode = 1;
});
