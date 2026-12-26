import { administrator } from "./administrators";
import { randomBytes, createHash, timingSafeEqual, scryptSync } from "node:crypto";
import { z } from "zod";
import { database, local } from "./repository";
import { ensure } from "./validation";
const token = () => randomBytes(32).toString("base64url");
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export const cookieName = "kw_local_session";
export const loopback = (host: string | null) =>
  !!host && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);
export type Account = { name: string; email: string };
export interface AuthProvider {
  verify(raw?: string): Account | undefined;
}
export const auth: AuthProvider = {
  verify(raw) {
    if (!local || !raw) return;
    const result = database()
      .prepare(
        "SELECT name,email FROM account JOIN sessions ON account.id=sessions.account_id WHERE digest=? AND expires>?",
      )
      .get(digest(raw), Date.now()) as Account | undefined;
    return result && administrator(result.email) ? { name: result.name, email: result.email } : undefined;
  },
};
const password = z
  .string()
  .min(12)
  .max(200)
  .regex(/[A-Z]/)
  .regex(/[a-z]/)
  .regex(/[0-9]/)
  .regex(/[^a-zA-Z0-9]/);
function hash(pass: string, salt = token()) {
  return salt + "." + scryptSync(pass, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 67108864 }).toString("hex");
}
function match(pass: string, value: string) {
  return timingSafeEqual(Buffer.from(value), Buffer.from(hash(pass, value.split(".")[0])));
}
export function setup(email: string, pass: string) {
  const identity = administrator(email);
  ensure(identity, "Unknown administrator.");
  return (
    database()
      .prepare("UPDATE account SET password=?,recovery=null,until=null WHERE email=? AND password IS NULL")
      .run(hash(password.parse(pass)), identity.email).changes === 1
  );
}
export function issueCode(email: string) {
  const code = token();
  const r = database()
    .prepare("UPDATE account SET recovery=? WHERE until>? AND recovery='requested' AND lower(email)=?")
    .run(digest(code), Date.now(), administrator(email)?.email ?? "");
  ensure(r.changes === 1, "Request a reset from the Forgot Password screen first.");
  return code;
}
const credentials = z.object({
  action: z.enum(["login", "forgot", "reset", "account", "logout", "revoke"]),
  email: z.email().max(254).optional(),
  password: z.string().max(200).optional(),
  code: z.string().max(128).optional(),
  name: z.string().trim().min(1).max(70).optional(),
  remember: z.boolean().optional(),
});
export function authenticate(input: unknown, raw?: string) {
  const { action, email, password: pass, code, name, remember } = credentials.parse(input);
  const sql = database(),
    now = Date.now();
  if (action === "logout" || action === "revoke" || action === "account") {
    const active = auth.verify(raw);
    ensure(active, "Sign in again.");
    if (action === "account") ensure(active.email === email, "The administrator email cannot be changed.");
    if (action === "logout") {
      sql.prepare("DELETE FROM sessions WHERE digest=?").run(digest(raw!));
      return;
    }
    if (action === "revoke") {
      sql
        .prepare("DELETE FROM sessions WHERE account_id=(SELECT id FROM account WHERE email=?)")
        .run(active.email);
      return;
    }
  }
  const who = administrator(email);
  const account =
    action === "reset"
      ? sql.prepare("SELECT * FROM account WHERE recovery=?").get(digest(code || ""))
      : sql.prepare("SELECT * FROM account WHERE email=?").get(who?.email ?? "");
  const scope = String(account?.id ?? "unknown");
  sql.prepare("DELETE FROM attempts WHERE time<?").run(now - 60000);
  ensure(
    Number(sql.prepare("SELECT count(*) n FROM attempts WHERE scope=?").get(scope)?.n) < 12,
    "Too many attempts. Wait one minute.",
  );
  sql.prepare("INSERT INTO attempts(time,scope) VALUES (?,?)").run(now, scope);
  if (action === "forgot") {
    if (who)
      sql
        .prepare("UPDATE account SET recovery='requested',until=? WHERE email=?")
        .run(now + 900000, who.email);
    return;
  }
  ensure(
    account && administrator(String(account.email)),
    action === "reset" ? "Invalid or expired recovery code." : "Check your email and password.",
  );
  if (action === "reset") {
    ensure(
      code && digest(code) === account.recovery && Number(account.until) > now,
      "Invalid or expired recovery code.",
    );
    ensure(
      password.safeParse(pass).success,
      "Use 12 or more characters including uppercase, lowercase, a number and a symbol.",
    );
    ensure(
      sql
        .prepare("UPDATE account SET password=?,recovery=NULL,until=NULL WHERE recovery=? AND until>?")
        .run(hash(pass!), digest(code), Date.now()).changes === 1,
      "Code expired.",
    );
    sql.prepare("DELETE FROM sessions WHERE account_id=?").run(account.id);
    return;
  }
  ensure(
    pass && typeof account.password === "string" && match(pass, account.password),
    "Check your email and password.",
  );
  if (action === "account") {
    ensure(email && name, "Enter your name and email.");
    sql.prepare("UPDATE account SET name=?,recovery=NULL,until=NULL WHERE id=?").run(name, account.id);
    sql.prepare("DELETE FROM sessions WHERE digest<>? AND account_id=?").run(digest(raw!), account.id);
    return;
  }
  ensure(email?.toLowerCase() === account.email, "Check your email and password.");
  const value = token(),
    seconds = remember ? 86400 : 3600;
  sql.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
  sql
    .prepare("INSERT INTO sessions(digest,expires,account_id) VALUES(?,?,?)")
    .run(digest(value), now + seconds * 1000, account.id);
  return { value, seconds };
}
