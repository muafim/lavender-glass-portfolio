import { cookies } from "next/headers";
import { z } from "zod";
import { ensure } from "./validation";
import { requestClient, verifiedAccount } from "./session";
import { preference, options } from "./ssr";

const body = z.object({
  action: z.enum(["login", "logout", "forgot", "reset", "account", "revoke"]),
  email: z.email().max(254).optional(),
  name: z.string().trim().min(1).max(70).optional(),
  password: z.string().min(1).max(200).optional(),
  remember: z.boolean().optional(),
});
export async function remoteAuth(input: unknown, origin: string) {
  const { action, email, password, remember } = body.parse(input);
  const client = await requestClient(true, action === "login" ? !!remember : undefined);
  const jar = await cookies();
  const auth = client.auth;
  const loginFailed = "Sign-in failed. Check your credentials and administrator access.";
  if (action === "forgot") {
    ensure(email, "Enter your login email.");
    const { error } = await auth.resetPasswordForEmail(email, { redirectTo: origin + "/auth/callback" });
    ensure(!error, "Unable to start recovery. Please try again later.");
    return;
  }
  if (action === "login") {
    ensure(password && email, loginFailed);
    const { error } = await auth.signInWithPassword({ email, password });
    ensure(!error, loginFailed);
    if (!(await verifiedAccount(client))) {
      await auth.signOut({ scope: "local" });
      throw new AccessDenied();
    }
    jar.set(
      preference,
      remember ? "1" : "",
      options(origin.startsWith("https:"), true, { maxAge: remember ? 31536000 : 0 }),
    );
    return;
  }
  if (action === "logout" || action === "revoke") {
    const { error } = await auth.signOut({ scope: action === "revoke" ? "global" : "local" });
    ensure(!error, "Sign out failed. Please retry.");
    jar.delete(preference);
    return;
  }
  const account = await verifiedAccount(client);
  if (!account) throw new AccessDenied();
  if (action === "reset") {
    ensure(
      password &&
        password.length >= 12 &&
        /[a-z]/.test(password) &&
        /[A-Z]/.test(password) &&
        /\d/.test(password) &&
        /[^\da-z]/i.test(password),
      "Use at least 12 characters with uppercase, lowercase, a number and a symbol.",
    );
    const { error } = await auth.updateUser({ password });
    ensure(!error, "Password update failed. Request a fresh recovery link and retry.");
    const signedOut = await auth.signOut({ scope: "global" });
    ensure(!signedOut.error, "Password changed. Sign out again to close active sessions.");
    jar.delete(preference);
    return;
  }
  // Hosted identities are immutable here. Password updates use the recovery flow.
  throw new AccessDenied();
}
export class AccessDenied extends Error {}
