"use client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  LayoutDashboard,
  User,
  BookOpen,
  Sparkles,
  Wrench,
  FolderOpen,
  Briefcase,
  GraduationCap,
  Users,
  Award,
  Library,
  Images,
  Link as LinkIcon,
  Settings,
  ExternalLink,
  LogOut,
  Menu,
  Search,
  Eye,
  ArrowLeft,
  Calendar,
  ChevronDown,
} from "lucide-react";
import { sections, kinds, single, singular, urlFor, type Store, type Kind } from "@/cms/model";
import type { Account } from "@/cms/auth";
import {
  Avatar,
  Brand,
  useCMS,
  useAdminReady,
  Context,
  Modal,
  Feedback,
  send,
  type Operation,
  type Confirm,
} from "./shared";
import { Dashboard, Listing } from "./Lists";
import { Editor } from "./Editor";
import { MediaLibrary } from "./Media";

const links = [
  ["Overview", ["dashboard"]],
  [
    "Content",
    [
      "profile",
      "about",
      "expertise",
      "skills",
      "projects",
      "experience",
      "education",
      "organizations",
      "committees",
      "certifications",
      "publications",
    ],
  ],
  ["Resources", ["media"]],
  ["Website", ["contact", "settings", "preview"]],
  ["Account", ["account"]],
] as const;
const icons = {
  dashboard: LayoutDashboard,
  profile: User,
  about: BookOpen,
  expertise: Sparkles,
  skills: Wrench,
  projects: FolderOpen,
  experience: Briefcase,
  education: GraduationCap,
  organizations: Users,
  committees: Calendar,
  certifications: Award,
  publications: Library,
  media: Images,
  contact: LinkIcon,
  settings: Settings,
  preview: ExternalLink,
  account: User,
};
const labels: Record<string, string> = {
  dashboard: "Dashboard",
  account: "Account Settings",
  preview: "Preview Website",
  media: "Media Library",
};
export function Workspace({
  initial,
  area,
  id,
  account,
  remote,
}: {
  remote: boolean;
  initial: Store;
  area: string;
  id?: string;
  account: Account;
}) {
  const ready = useAdminReady();
  const [store, setStore] = useState(initial),
    [query, search] = useState(""),
    [drawer, open] = useState(false),
    [question, confirm] = useState<Confirm>(),
    [busy, pending] = useState(false),
    [error, fail] = useState(""),
    [message, notify] = useState("");
  const changed = useRef(false),
    retry = useRef<() => void>(undefined),
    lock = useRef(false);
  const kind = area as Kind;
  const group = links.find(([, items]) => items.some((k) => k === area))![0];
  const name = labels[area] ?? sections[kind]?.[0];
  const title =
    area === "dashboard"
      ? "Dashboard Overview"
      : area === "preview"
        ? "Live Website Preview"
        : id
          ? singular(kind) + " Editor"
          : (sections[kind]?.[1] ?? name);
  useEffect(() => {
    function guard(e: BeforeUnloadEvent) {
      if (changed.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notify(""), 3500);
      return () => clearTimeout(t);
    }
  }, [message]);
  const leave = (url: string) => {
    changed.current = false;
    location.assign(url);
  };
  function navigate(url: string) {
    if (changed.current)
      confirm({
        title: "Discard unsaved changes?",
        description: "Leaving will discard the changes in this editor.",
        action: "Discard Changes",
        onConfirm: () => leave(url),
      });
    else leave(url);
  }
  const operate: Operation = async (body, note, done) => {
    if (lock.current) return;
    lock.current = true;
    pending(true);
    fail("");
    notify("");
    try {
      const form = body instanceof FormData;
      if (form) body.set("revision", String(store.revision));
      const result = await send(
        form ? "upload" : "content",
        form ? body : { ...body, revision: store.revision },
      );
      setStore(result.store);
      notify(result.notice || note);
      done?.(result.id, result.store);
    } catch (e) {
      fail((e as Error).message);
      retry.current = () => operate(body, note, done);
    } finally {
      pending(false);
      lock.current = false;
    }
  };
  async function exit(all = false) {
    try {
      await send("auth", { action: all ? "revoke" : "logout" });
      leave("/admin/login");
    } catch (e) {
      fail((e as Error).message);
      retry.current = () => exit(all);
    }
  }
  function sidebar() {
    return (
      <nav aria-label="Portfolio management">
        {links.map(([section, items]) => (
          <details key={section} open>
            <summary>
              {section}
              <ChevronDown />
            </summary>
            {items.map((k) => {
              const Icon = icons[k];
              return (
                <a
                  key={k}
                  aria-current={area === k ? "page" : undefined}
                  href={k === "dashboard" ? "/admin" : "/admin/" + k}
                >
                  <Icon />
                  {labels[k] ?? sections[k as Kind][0]}
                </a>
              );
            })}
            {section === "Account" && (
              <button
                onClick={() =>
                  changed.current
                    ? confirm({
                        title: "Discard unsaved changes?",
                        description: "Sign out and discard this edit.",
                        action: "Sign Out",
                        onConfirm: () => exit(),
                      })
                    : exit()
                }
              >
                <LogOut />
                Sign Out
              </button>
            )}
          </details>
        ))}
      </nav>
    );
  }
  const results = store.entries
    .filter((e) =>
      [e.work.fields.title, e.work.fields.organization, sections[e.kind][0], e.work.fields.slug]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .slice(0, 8);
  const editing = kinds.includes(kind) && (!!id || single(kind));
  return (
    <Context.Provider
      value={{
        failure: error,
        remote,
        store,
        operate,
        busy,
        confirm,
        dirty: (v) => {
          changed.current = v;
        },
        navigate,
        leave,
      }}
    >
      <div
        className="cms shell"
        inert={!ready}
        onClickCapture={(e) => {
          const a = (e.target as HTMLElement).closest("a");
          if (!a || a.target || e.ctrlKey || e.metaKey || e.shiftKey || !changed.current) return;
          e.preventDefault();
          navigate(a.href);
        }}
      >
        <aside className="panel side" aria-label="Administration">
          <Brand />
          {sidebar()}
        </aside>
        {drawer && (
          <Modal variant="drawer" title="Karina Wahyu" close={() => open(false)}>
            {sidebar()}
          </Modal>
        )}
        <main>
          <header className="panel bar">
            <button
              className="icon mobile"
              aria-label={id ? "Back to list" : "Open navigation"}
              onClick={() => (id ? navigate(urlFor(kind)) : open(true))}
            >
              {id ? <ArrowLeft /> : <Menu />}
            </button>
            <div className="crumb">
              <small>
                {group} / {name}
              </small>
              <h1>{title}</h1>
            </div>
            <h1 className="mobile">
              {id ? "Edit " + singular(kind) : area === "dashboard" ? "Karina CMS" : name}
            </h1>
            <div
              className="search"
              onKeyDown={(e) => {
                if (e.key === "Escape") search("");
              }}
            >
              <span className="wrap">
                <Search />
                <input
                  aria-label="Search content"
                  type="search"
                  placeholder="Search content…"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </span>
              {query.trim() && (
                <div className="panel results">
                  {results.map((e) => (
                    <a key={e.id} href={urlFor(e.kind, e.id)}>
                      <small>{sections[e.kind][0]}</small>
                      {e.work.fields.title}
                    </a>
                  ))}
                  {!results.length && "No matching content"}
                </div>
              )}
            </div>
            <Link prefetch={false} href="/admin/preview" className="btn previewLink">
              <Eye />
              Preview Website
            </Link>
            <Link prefetch={false} href="/admin/account" title="My account" className="user">
              <Avatar />
              <div>
                {account.name} <small>Portfolio Administrator</small>
              </div>
            </Link>
          </header>
          {error && <Feedback error={error} retry={retry.current} />}
          {message && (
            <div role="status" className="toast">
              {message}
            </div>
          )}
          {area === "dashboard" ? (
            <Dashboard name={account.name} />
          ) : area === "account" ? (
            <AccountForm remote={remote} account={account} exit={() => exit(true)} />
          ) : area === "preview" ? (
            <Preview />
          ) : area === "media" ? (
            <MediaLibrary />
          ) : editing ? (
            <Editor kind={kind} id={id} />
          ) : (
            <Listing kind={kind} />
          )}
        </main>
        {question && (
          <Modal title={question.title} close={() => confirm(undefined)} variant="confirm">
            <p>{question.description}</p>
            <div className="actions">
              <button className="btn" onClick={() => confirm(undefined)}>
                {question.title.startsWith("Discard") ? "Keep Editing" : "Cancel"}
              </button>
              <button
                className="danger"
                onClick={() => {
                  confirm(undefined);
                  question.onConfirm();
                }}
              >
                {question.action}
              </button>
            </div>
          </Modal>
        )}
      </div>
    </Context.Provider>
  );
}
function AccountForm({ account, exit, remote }: { remote: boolean; account: Account; exit: () => void }) {
  const { dirty } = useCMS();
  const [error, set] = useState(""),
    [pending, busy] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    busy(true);
    try {
      const result = await send("auth", {
        action: "account",
        ...Object.fromEntries(new FormData(e.currentTarget)),
      });
      dirty(false);
      if (result.notice) {
        set(result.notice);
        busy(false);
      } else location.reload();
    } catch (err) {
      set((err as Error).message);
      busy(false);
    }
  }
  return (
    <form method="post" onChange={() => dirty(true)} className="panel stack" onSubmit={save}>
      <div className="user">
        <Avatar />
        <div>
          {account.name}
          <small>Portfolio Administrator · {account.email}</small>
        </div>
      </div>
      <div className="formGrid">
        <label>
          Display name
          <input required name="name" readOnly={remote} defaultValue={account.name} />
        </label>
        <label>
          Admin email
          <input required type="email" name="email" readOnly defaultValue={account.email} />
        </label>
        {!remote && (
          <label>
            Current password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
        )}
      </div>
      <Feedback error={error} />
      <div className="row">
        <button type="button" className="remove" onClick={exit}>
          Sign Out of All Sessions
        </button>
        <Link prefetch={false} href="/admin/forgot-password">
          Reset password
        </Link>
        {!remote && (
          <button className="primary" disabled={pending}>
            {pending ? "Updating…" : "Update Account"}
          </button>
        )}
      </div>
    </form>
  );
}
function Preview() {
  const [width, set] = useState(1440);
  const path = useSearchParams().get("slug") ?? "";
  const ref = useRef<HTMLDivElement>(null);
  const [size, resize] = useState(0);
  useEffect(() => {
    const o = new ResizeObserver(([entry]) => resize(entry.contentRect.width));
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  const scale = Math.min(1, size / width);
  const src = "/admin/site" + (/^[a-z0-9-]+$/.test(path) ? "/projects/" + path : "");
  return (
    <>
      <div className="panel row">
        <a className="btn" href={src} target="_blank" rel="noopener">
          Open saved drafts <ExternalLink />
        </a>
        <div className="tabs">
          {[1440, 768, 390].map((w, i) => (
            <button key={w} aria-pressed={width === w} onClick={() => set(w)}>
              {["Desktop", "Tablet", "Mobile"][i]}
            </button>
          ))}
        </div>
      </div>
      <div className="panel frame" ref={ref}>
        {size > 0 && (
          <iframe
            title="Private portfolio preview"
            style={{ width, height: Math.round(770 / scale), transform: "scale(" + scale + ")" }}
            src={src}
          />
        )}
      </div>
    </>
  );
}
