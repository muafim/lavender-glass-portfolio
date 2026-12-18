"use client";

import { useRef, useState, type FormEvent } from "react";
import { contactSchema, draftSchema, messageText } from "@/lib/contact";
import { Icon } from "../Icon";
import styles from "./Home.module.css";

const fields = [
  ["name","Name","Your name"], ["email","Email","Your email address"],
  ["subject","Subject","What would you like to discuss?"], ["message","Message","Write your message"],
] as const;

export function ContactForm({ enabled }: { enabled: boolean }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle"|"pending"|"error"|"success">("idle");
  const [status, setStatus] = useState("");
  const busy = useRef(false);
  const pending = state === "pending";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const form = event.currentTarget;
    const raw = Object.fromEntries(new FormData(form));
    const copy = !enabled || (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "copy";
    const result = (copy ? draftSchema : contactSchema).safeParse(raw);
    if (!result.success) {
      const invalid = Object.fromEntries(result.error.issues.map(issue => [String(issue.path[0]), issue.message]));
      setErrors(invalid);
      setState("error");
      setStatus("Please check the highlighted fields.");
      form.querySelector<HTMLElement>('[name="' + Object.keys(invalid)[0] + '"]')?.focus();
      return;
    }
    busy.current = true;
    setErrors({});
    setState("pending");
    setStatus(copy ? "Copying…" : "Sending…");
    try {
      if (copy) {
        await navigator.clipboard.writeText(messageText(result.data));
        setStatus("Draft copied. Nothing was sent.");
      } else {
        const response = await fetch("/api/contact", {
          method: "POST", redirect: "error", body: JSON.stringify(result.data), headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15000),
        });
        const receipt = await response.json();
        if (response.status !== 200 || receipt?.accepted !== true || Object.keys(receipt).length !== 1) {
          setState("error");
          setStatus(response.status === 429 ? "Too many attempts. Try again in a minute." : "Delivery could not be confirmed. Your draft is still here.");
          return;
        }
        form.reset();
        setStatus("The email service accepted your message.");
      }
      setState("success");
    } catch {
      setState("error");
      setStatus(copy ? "Clipboard unavailable. Select and copy the text manually." : "Delivery could not be confirmed. Your draft is still here.");
    } finally {
      busy.current = false;
    }
  }
  return (
    <form className={styles.form} method="dialog" aria-label={enabled ? "Contact form" : "Local message draft"}
      aria-busy={pending} noValidate onSubmit={submit} onChange={() => { if (busy.current) return; setStatus(""); setState("idle"); setErrors({}); }}>
      {fields.map(([name,label,placeholder]) => {
        const required = name === "message" || (enabled && name !== "subject");
        const props = { name, required, placeholder, readOnly: pending, "aria-invalid": Boolean(errors[name]),
          "aria-describedby": errors[name] ? name + "-error" : undefined };
        return <label key={name}>{label}{required && " (required)"}
          {name === "message" ? <textarea {...props} rows={4} maxLength={4000}/> :
            <input {...props} maxLength={name === "email" ? 254 : 120} type={name === "email" ? "email" : "text"}
              autoComplete={name === "subject" ? "off" : name}/>}
          {errors[name] && <small id={name + "-error"}>{errors[name]}</small>}
        </label>;
      })}
      <input className={styles.trap} name="website" autoComplete="off" tabIndex={-1} aria-hidden="true" />
      <div>
        <span role="status" data-error={state === "error"}>{status}</span>
        {enabled && <button type="submit" disabled={pending} className="darkButton">Send Message <Icon name="arrow" size={16}/></button>}
        {(!enabled || state === "error") && <button type="submit" value="copy" disabled={pending} className={enabled ? "glassButton" : "darkButton"}>Copy Draft <Icon name="copy" size={16}/></button>}
      </div>
    </form>
  );
}
