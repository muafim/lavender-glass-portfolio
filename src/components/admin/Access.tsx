"use client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff, ArrowLeft, Mail, LockKeyhole } from "lucide-react";
import Image from "next/image";
import { Brand, send, Feedback, useAdminReady } from "./shared";

export function Access({ area, remote }: { area: string; remote: boolean }) {
  const expired = useSearchParams().has("expired");
  const ready = useAdminReady();
  const login = area === "login",
    reset = area === "reset-password";
  const [show, setShow] = useState(false),
    [error, setError] = useState(""),
    [pending, busy] = useState(false),
    [done, success] = useState(false);
  const title = login ? "Sign In" : reset ? "Reset Password" : "Forgot Password";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (reset && data.password !== data.repeat) return setError("Passwords must match.");
    busy(true);
    setError("");
    try {
      await send("auth", {
        ...data,
        remember: !!data.remember,
        action: login ? "login" : reset ? "reset" : "forgot",
      });
      if (login) location.replace("/admin");
      else success(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busy(false);
    }
  }
  return (
    <main className="cms auth" inert={!ready}>
      <section>
        <Brand />
        <div className="panel identity">
          <Image
            loading="eager"
            unoptimized
            width={180}
            height={230}
            src="/api/media/avatar"
            alt="Karina Wahyu Sri Utami"
          />
          <div>
            <span className="tag">
              {login ? "Portfolio CMS" : reset ? "Security update" : "Account recovery"}
            </span>
            <h2>
              {login
                ? "Manage your digital identity with clarity."
                : reset
                  ? "Set a new password"
                  : "Recover administrator access"}
            </h2>
            <p>
              {login
                ? "Update case studies, research publications, experience records, and media assets for your portfolio."
                : remote
                  ? "Use your recovery link in the browser where you requested it."
                  : "Use a single-use code from your local development terminal."}
            </p>
          </div>
        </div>
      </section>
      <form method="post" className="panel stack" onSubmit={submit}>
        {!login && (
          <Link prefetch={false} href="/admin/login">
            <ArrowLeft /> Back to Sign In
          </Link>
        )}
        <div>
          <h1>{title}</h1>
          <p>
            {login
              ? "Enter your administrator credentials to continue."
              : reset
                ? "Create a new password for your account."
                : "Enter your admin email to request a password reset."}
          </p>
        </div>
        <Feedback
          error={
            error ||
            (!done && remote && expired ? "The recovery link is invalid or expired. Request a new one." : "")
          }
        />
        {done ? (
          <div role="status" className="notice">
            {reset ? (
              "Password updated successfully."
            ) : remote ? (
              "If the account is eligible, check your inbox for a reset link. Open it in this browser."
            ) : (
              <>
                If the account matches, run <code>npm run cms:recovery -- your-email</code> in the project
                terminal within 15 minutes. No email is sent.
              </>
            )}{" "}
            <a href={reset || remote ? "/admin/login" : "/admin/reset-password"}>
              {reset || remote ? "Sign In" : "Enter recovery code"}
            </a>
          </div>
        ) : (
          <>
            {reset && remote ? null : reset ? (
              <label>
                Recovery code
                <input required name="code" autoComplete="one-time-code" />
              </label>
            ) : (
              <label>
                Email address
                <span className="wrap">
                  <Mail />
                  <input required name="email" type="email" autoComplete="username" />
                </span>
              </label>
            )}
            {(login || reset) && (
              <label>
                {reset ? "New password" : "Password"}
                <span className="wrap">
                  <LockKeyhole />
                  <input
                    required
                    name="password"
                    type={show ? "text" : "password"}
                    autoComplete={reset ? "new-password" : "current-password"}
                  />
                  <button
                    type="button"
                    className="icon"
                    aria-label={show ? "Hide password" : "Show password"}
                    onClick={() => setShow(!show)}
                  >
                    {show ? <EyeOff /> : <Eye />}
                  </button>
                </span>
              </label>
            )}
            {reset && (
              <>
                <label>
                  Confirm new password
                  <input required type="password" name="repeat" autoComplete="new-password" />
                </label>
                <p>Use 12 or more characters including uppercase, lowercase, a number and a symbol.</p>
              </>
            )}
            {login && (
              <div className="row">
                <label className="check">
                  <input name="remember" type="checkbox" />
                  Remember me
                </label>
                <Link prefetch={false} href="/admin/forgot-password">
                  Forgot password?
                </Link>
              </div>
            )}
            <button className="primary" disabled={pending}>
              {pending ? "Please wait…" : login ? "Sign In" : reset ? "Update Password" : "Request Reset"}
            </button>
          </>
        )}
      </form>
    </main>
  );
}
