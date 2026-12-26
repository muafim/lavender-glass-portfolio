import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
// Test-only HTTP contract for the official Supabase client. PostgreSQL and RLS are real.
// Auth responses and Storage bytes are fixture data. No live provider is contacted.
import { administrators } from "../src/cms/administrators";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import type { Client } from "pg";
import { once } from "node:events";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/cms/database.types";

export async function localApi(db: Client, files: ReadonlyMap<string, Buffer> = new Map()) {
  const publishCounts: { rows: number; keys: number }[] = [];
  const owner = randomUUID(),
    second = randomUUID(),
    member = randomUUID(),
    key = "sb_publishable_" + randomBytes(20).toString("hex");
  const adminMail = administrators[0].email,
    secondMail = administrators[1].email;
  const people = new Map<string, string>([
    [owner, adminMail],
    [second, secondMail],
    [member, "member@example.invalid"],
  ]);
  const passwords = new Map([...people].map(([id]) => [id, randomBytes(24).toString("hex") + "Q!7x"]));
  const userId = (email: string) => [...people].find(([, addr]) => addr === email)?.[0];
  const recoveries = new Map<string, { verifier: string; id: string }>();
  const codes = new Map<string, string>();
  const tokens = new Map<string, string>(),
    refresh = new Map<string, string>(),
    blobs = new Map(files);
  let recoveryRedirect = "",
    refreshes = 0;
  const user = (id: string) => ({
    id,
    email: people.get(id),
    aud: "authenticated",
    role: "authenticated",
    app_metadata: {},
    user_metadata: { role: "administrator", display_name: "Untrusted name" },
    created_at: new Date().toISOString(),
  });
  for (const [id, email] of people) {
    await db.query("insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())", [id, email]);
  }
  const provision = (karina: string) =>
    db.query(
      readFileSync("supabase/provision-admins.sql", "utf8")
        .replace("<FIRDAUS_AUTH_UUID>", owner)
        .replace("<KARINA_AUTH_UUID>", karina),
    );
  await assert.rejects(provision(member), /verified, active accounts/);
  assert.equal((await db.query("select count(*) from portfolio_private.admins")).rows[0].count, "0");
  await provision(second);
  await provision(second);
  console.log("PASS exact owner provisioning script rejects mismatched IDs atomically and safely replays");
  let queue = Promise.resolve();
  async function handle(req: IncomingMessage, res: ServerResponse) {
    const path = new URL(req.url!, "http://127.0.0.1");
    const send = (data: unknown, status = 200) => {
      res.setHeader("content-type", "application/json");
      res.writeHead(status);
      res.end(JSON.stringify(data));
    };
    if (req.headers.apikey !== key) return send({}, 403);
    const parts: Buffer[] = [];
    for await (const part of req) parts.push(part);
    const body = Buffer.concat(parts);
    const params =
      body.length && req.headers["content-type"]?.includes("application/json")
        ? JSON.parse(body.toString())
        : {};
    const token = req.headers.authorization?.slice(7) ?? "";
    const uid = tokens.get(token);
    if (path.pathname.startsWith("/auth/v1/")) {
      const uri = path.pathname.slice(9);
      if (uri === "recover") {
        const id = userId(params.email);
        if (id) {
          const code = randomUUID();
          recoveries.set(code, { id, verifier: params.code_challenge });
          codes.set(params.email, code);
        }
        recoveryRedirect = path.searchParams.get("redirect_to") ?? "";
        return send({});
      }
      if (uri === "token") {
        let id: string | undefined;
        const grant = path.searchParams.get("grant_type");
        const candidate = userId(params.email);
        if (grant === "password" && candidate && params.password === passwords.get(candidate)) id = candidate;
        if (grant === "refresh_token") {
          id = refresh.get(params.refresh_token);
          refreshes++;
        }
        const recovery = recoveries.get(params.auth_code);
        if (
          grant === "pkce" &&
          recovery &&
          createHash("sha256").update(params.code_verifier).digest("base64url") === recovery.verifier
        ) {
          id = recovery.id;
          recoveries.delete(params.auth_code);
        }
        if (!id) return send({ error: "invalid_grant", message: "Invalid test login" }, 400);
        const iat = Math.floor(Date.now() / 1000);
        const json = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
        const access = [
          json({ alg: "HS256", typ: "JWT" }),
          json({ sub: id, role: "authenticated", iat, exp: iat + 3600, jti: randomUUID() }),
          randomBytes(20).toString("base64url"),
        ].join(".");
        const next = randomUUID();
        tokens.set(access, id);
        refresh.set(next, id);
        return send({
          access_token: access,
          refresh_token: next,
          token_type: "bearer",
          expires_in: 3600,
          user: user(id),
        });
      }
      if (!uid) return send({ message: "Not signed in" }, 401);
      if (uri === "user") {
        if (req.method === "PUT" && params.password) passwords.set(uid, params.password);
        return send(user(uid));
      }
      if (uri === "logout") {
        tokens.delete(token);
        return send({});
      }
      return send({}, 404);
    }
    await db.query("begin");
    try {
      await db.query(uid ? "set local role authenticated" : "set local role anon");
      await db.query("select set_config('request.jwt.claim.sub',$1,true)", [uid ?? ""]);
      const rpc = path.pathname.split("/").at(-1)!;
      let output: unknown;
      if (path.pathname.startsWith("/rest/v1/rpc/")) {
        const calls: Record<string, [string, unknown[]]> = {
          portfolio_read: ["select public.portfolio_read($1) as data", [params.editing]],
          portfolio_commit: [
            "select public.portfolio_commit($1,$2,$3) as data",
            [params.expected, params.batches, params.importing],
          ],
          portfolio_is_admin: ["select public.portfolio_is_admin() as data", []],
          portfolio_asset: ["select public.portfolio_asset($1) as data", [params.asset]],
        };
        const call = calls[rpc];
        if (!call) throw Error("Unknown fixture RPC");
          const intent = params.batches?.intent;
          if (rpc === "portfolio_commit" && intent?.module === "projects" && intent.action === "publish") {
            publishCounts.push({
              rows: params.batches.project_media.filter((r: { project_id: string; status: string }) =>
                r.project_id === intent.id && r.status === "published").length,
              keys: intent.children.filter((k: string) => k.startsWith("project_media:published:")).length,
            });
          }
        output = (await db.query(call[0], call[1])).rows[0].data;
      } else if (path.pathname.startsWith("/storage/v1/object/")) {
        const [bucket, ...rest] = path.pathname
          .slice("/storage/v1/object/".length)
          .replace(/^authenticated\//, "")
          .split("/");
        const name = rest.join("/") || params.prefixes?.[0];
        const value = bucket + "/" + name;
        if (req.method === "POST") {
          await db.query("insert into storage.objects values ($1,$2)", [bucket, name]);
          blobs.set(value, body);
          output = { Key: value, Id: name };
        } else if (req.method === "DELETE") {
          const removed = await db.query(
            "delete from storage.objects where bucket_id=$1 and name=$2 returning name",
            [bucket, name],
          );
          if (removed.rowCount) blobs.delete(value);
          output = removed.rows;
        } else {
          const r = await db.query("select name from storage.objects where bucket_id=$1 and name=$2", [
            bucket,
            name,
          ]);
          if (r.rowCount) output = blobs.get(value);
        }
      }
      await db.query("commit");
      if (Buffer.isBuffer(output)) {
        res.writeHead(200, { "content-type": "application/octet-stream" });
        res.end(output);
      } else if (output === undefined) send({ message: "Not found" }, 404);
      else send(output);
    } catch (e) {
      await db.query("rollback");
      const error = e as { code?: string; message?: string };
      if (!["42501", "40001", "23505", "23503", "P0001"].includes(error.code ?? ""))
        console.error("PostgreSQL fixture", error.code, error.message?.slice(0, 150));
      send({ message: "Rejected by fixture", code: error.code }, 403);
    }
  }
  const api = createServer((req, res) => {
    queue = queue
      .then(() => handle(req, res))
      .catch(() => {
        res.writeHead(500);
        res.end();
      });
  });
  api.listen(0, "127.0.0.1");
  await once(api, "listening");
  const address = api.address();
  if (!address || typeof address === "string") throw Error("No fixture port");
  const url = "http://127.0.0.1:" + address.port;
  function client() {
    return createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return {
    url,
    publishCounts,
    key,
    owner,
    second,
    secondMail,
    pass: (email: string) => passwords.get(userId(email)!)!,
    adminMail,
    client,
    code: (email: string) => codes.get(email)!,
    redirect: () => recoveryRedirect,
    refreshes: () => refreshes,
    close: () => {
      api.close();
      api.closeAllConnections();
    },
  };
}
