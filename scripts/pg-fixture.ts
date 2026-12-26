// Standalone loopback test only. No connection strings or project settings are read.
import { execFileSync } from "node:child_process";
import {
  realpathSync,
  readFileSync,
  readdirSync,
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  unlinkSync,
} from "node:fs";
import { rm } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { randomBytes, randomInt } from "node:crypto";
import { Client } from "pg";
import { basename, dirname, join, resolve } from "node:path";

export async function fixture(test: (db: Client, connectPeer: () => Promise<Client>) => Promise<void>) {
  mkdirSync(".qa", { recursive: true });
  const base = realpathSync(".qa");
  if (base !== join(realpathSync("."), ".qa")) throw Error("Expected an in-project fixture directory.");
  const root = mkdtempSync(".qa/cms-pg-");
  const password = randomBytes(32).toString("hex");
  const port = randomInt(49152, 61500);
  const bin = (name: string) => (process.env.PG_BIN ? join(process.env.PG_BIN, name) : name);
  const run = (name: string, args: string[], input?: string) =>
    execFileSync(bin(name), args, {
      input,
      windowsHide: true,
      encoding: "utf8",
      stdio: name === "pg_ctl" ? "ignore" : "pipe",
    });
  const pw = root + ".tmp";
  writeFileSync(pw, password + "\n", { mode: 0o600, flag: "wx" });
  try {
    run("initdb", [
      "-D",
      root,
      "-A",
      "scram-sha-256",
      "-U",
      "postgres",
      "--encoding=UTF8",
      "--no-locale",
      "--pwfile=" + pw,
    ]);
  } finally {
    unlinkSync(pw);
  }
  run("pg_ctl", ["-D", root, "-l", join(root, "test.log"), "-o", "-h 127.0.0.1 -p " + port, "-w", "start"]);
  const config = {
    host: "127.0.0.1",
    port,
    user: "postgres",
    database: "postgres",
    password,
    ssl: false,
  };
  const db = new Client(config);
  try {
    await db.connect();
    await db.query(`
 create role anon;create role authenticated;
 create schema auth; create table auth.users(id uuid primary key, email text unique,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
 create function auth.uid() returns uuid stable language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create schema storage;
 create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
 alter table storage.objects enable row level security;
 grant usage on schema storage to anon,authenticated;
 grant select,insert,update,delete on storage.objects to anon,authenticated;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 `);
    for (const f of readdirSync("supabase/migrations")
      .filter((f) => f.endsWith(".sql"))
      .sort())
      await db.query(readFileSync("supabase/migrations/" + f, "utf8"));
    await test(db, async () => {
      const peer = new Client(config);
      await peer.connect();
      return peer;
    });
  } finally {
    await db.end().catch(() => {});
    run("pg_ctl", ["-D", root, "-w", "stop"]);
    // Remove only this run's newly-created disposable cluster after a successful shutdown.
    const target = realpathSync(root);
    if (
      target === resolve(root) &&
      dirname(target) === base &&
      /^cms-pg-[a-zA-Z0-9]{6}$/.test(basename(target))
    ) {
      // On Windows pg_ctl can return just before the last process releases the data directory.
      if (process.platform === "win32") await delay(1200);
      await rm(target, { recursive: true, maxRetries: 8, retryDelay: 250 });
    }
  }
}

// Generate types from the migrated PostgreSQL catalog without contacting a hosted account.
export async function generate(db: Client) {
  const type = (v: string): string =>
    ({
      bool: "boolean",
      int4: "number",
      int8: "number",
      jsonb: "Json",
      text: "string",
      timestamptz: "string",
      portfolio_status: "Status",
    })[v] ??
    (() => {
      throw Error("Unmapped type " + v);
    })();
  const tables: Record<string, string[]> = {};
  const status = (await db.query("select unnest(enum_range(null::public.portfolio_status)) as label")).rows
    .map((r) => JSON.stringify(r.label))
    .join(" | ");
  for (const row of (
    await db.query(
      "select * from information_schema.columns where table_schema='public' order by table_name,ordinal_position",
    )
  ).rows) {
    (tables[row.table_name] ??= []).push(
      row.column_name + ": " + type(row.udt_name) + (row.is_nullable === "YES" ? " | null" : ""),
    );
  }
  const procs = (
    await db.query(`select proname,proargnames,pronargdefaults,prorettype::regtype::text as result,
 array(select typname::text from unnest(proargtypes) with ordinality a(id,n) join pg_type t on a.id=t.oid order by n) args
 from pg_proc where pronamespace='public'::regnamespace and proname like 'portfolio_%' order by proname`)
  ).rows;
  const functions = procs.map((p) => {
    const fields = p.args.map(
      (a: string, i: number) =>
        p.proargnames[i] + (p.args.length - i <= p.pronargdefaults ? "?" : "") + ": " + type(a),
    );
    return (
      "      " +
      p.proname +
      ": { Args: " +
      (fields.length ? "{ " + fields.join("; ") + " }" : "Record<never, never>") +
      "; Returns: " +
      type(({ integer: "int4", boolean: "bool" } as Record<string, string>)[p.result] ?? p.result) +
      " }"
    );
  });
  const content = [
    "// Generated by npm run cms:types against the local migration fixture. Do not edit.",
    "export type Json = null | boolean | number | string | Json[] | { [key: string]: Json | undefined };",
    "type Status = " + status + ";",
    "// Mutations are restricted to RPC. Direct client-side inserts and updates are intentionally disabled.",
    "type Table<Row> = { Row: Row; Insert: never; Update: never; Relationships: [] };",
    "export type Database = {",
    "  public: {",
    "    Tables: {",
    ...Object.entries(tables).map(
      ([name, cols]) =>
        "      " + name + ": Table<{\n" + cols.map((c) => "        " + c).join("\n") + "\n      }>",
    ),
    "    }",
    "    Views: Record<never, never>",
    "    Functions: {",
    ...functions,
    "    }",
    "    Enums: { portfolio_status: Status }",
    "    CompositeTypes: Record<never, never>",
    "  }",
    "};",
    "",
  ].join("\n");
  writeFileSync("src/cms/database.types.ts", content);
  console.log(Object.keys(tables).length, "tables and", functions.length, "RPCs generated.");
}
if (process.argv.includes("--generate"))
  fixture(generate).catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
