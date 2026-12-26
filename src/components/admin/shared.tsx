"use client";
import {
  createContext,
  useContext,
  useRef,
  useLayoutEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { Store, Entry } from "@/cms/model";
import { X } from "lucide-react";
import Image from "next/image";

// As in the public gallery, keep server-rendered actions inert until React can handle them.
const subscribe = () => () => {};
export function useAdminReady() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

export function Avatar() {
  return (
    <Image
      loading="eager"
      className="avatar"
      src="/api/media/avatar"
      alt=""
      width={40}
      height={40}
      unoptimized
    />
  );
}
export function Brand() {
  return (
    <div className="brand">
      <b>KW</b>
      <div>
        Karina Wahyu<small>Portfolio CMS</small>
      </div>
    </div>
  );
}
export async function send(endpoint: string, body: object) {
  const form = body instanceof FormData;
  const res = await fetch("/api/admin/" + endpoint, {
    method: "POST",
    headers: { "x-kw-cms": "1", ...(!form ? { "content-type": "application/json" } : {}) },
    body: form ? body : JSON.stringify(body),
  });
  if (res.status === 401) {
    location.replace("/admin/login");
    throw Error("Session expired.");
  }
  if (res.status === 413) throw Error("The upload is too large. Choose a smaller file.");
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Unable to save. Try again.");
  return data as { store: Store; id: string; notice?: string };
}
export function Modal({
  title,
  close,
  children,
  variant = "",
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  variant?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!;
    const trigger = document.activeElement;
    d.showModal();
    return () => {
      d.close();
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className={variant}
      role={variant === "confirm" ? "alertdialog" : "dialog"}
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="row">
        <h2>{title}</h2>
        <button type="button" className="icon" aria-label="Close dialog" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Status({ entry: e }: { entry: Entry }) {
  return (
    <span className={"status " + e.status}>
      {e.status === "draft" && e.live ? "Draft · live version" : e.status}
    </span>
  );
}
export type Confirm = { title: string; description: string; action: string; onConfirm: () => void };
export type Operation = (
  body: Record<string, unknown> | FormData,
  message: string,
  done?: (id: string, store: Store) => void,
) => Promise<void>;
export const Context = createContext<{
  failure: string;
  remote: boolean;
  store: Store;
  operate: Operation;
  busy: boolean;
  confirm: (value: Confirm) => void;
  dirty: (changed: boolean) => void;
  navigate: (path: string) => void;
  leave: (path: string) => void;
} | null>(null);
export function useCMS() {
  return useContext(Context)!;
}
export function Feedback({ error, retry }: { error: string; retry?: () => void }) {
  return error ? (
    <div className="alert row" role="alert">
      {error}
      {retry && (
        <button type="button" onClick={retry}>
          Retry
        </button>
      )}
    </div>
  ) : null;
}
