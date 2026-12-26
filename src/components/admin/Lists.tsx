"use client";
import Link from "next/link";
import { useState } from "react";
import Image from "next/image";
import {
  FolderOpen,
  Briefcase,
  Award,
  BookOpen,
  Plus,
  UserPen,
  ImagePlus,
  FolderPlus,
  BriefcaseBusiness,
  SearchX,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { sections, urlFor, sorted, singular, blank, type Kind, type Entry } from "@/cms/model";
import { useCMS, Status } from "./shared";
const date = (iso: string) => iso.slice(0, 10);
const metrics = ["projects", "experience", "certifications", "publications"] as const;
export function Dashboard({ name }: { name: string }) {
  const {
    store: { entries, media },
  } = useCMS();
  const { remote } = useCMS();
  const recent = [...entries].sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 5);
  const settings = entries.find((e) => e.kind === "settings")!.live!.fields;
  return (
    <div className="stack dashboard">
      <div className="panel row welcome">
        <div>
          <h2>Welcome back, {name.split(" ")[0]}</h2>
          <p>Manage your portfolio content and website settings.</p>
        </div>
        <div className="buttons">
          <Link prefetch={false} className="btn" href="/admin/preview">
            Preview Website
          </Link>
          <Link prefetch={false} className="primary" href="/admin/profile">
            Edit Profile
          </Link>
        </div>
      </div>
      <div className="metrics">
        {metrics.map((kind, i) => {
          const Icon = [FolderOpen, Briefcase, Award, BookOpen][i];
          const rows = sorted(entries, kind);
          return (
            <a className="panel" href={urlFor(kind)} key={kind}>
              <div className="row">
                {sections[kind][0]} <Icon />
              </div>
              <b>{rows.length}</b>
              <small>
                {rows.filter((e) => e.live).length} published ·{" "}
                {rows.filter((e) => e.status === "draft").length} drafts
              </small>
            </a>
          );
        })}
      </div>
      <div className="split">
        <section className="panel stack overview">
          <div className="row">
            <h2 className="subheading">Website Overview</h2>
            <span className="status published">{remote ? "Supabase" : "Local"}</span>
          </div>
          <div>
            <p>Website address</p>
            <code>{settings.canonical || (remote ? "Connected website" : "Local development")}</code>
          </div>
          <div className="row">
            <p>Last updated</p>
            <code>{date(recent[0].updated)}</code>
          </div>
          <a className="primary" target="_blank" rel="noopener" href="/">
            Open Website
          </a>
        </section>
        <section className="panel">
          <h2 className="subheading">Quick Actions</h2>
          <div className="quick">
            {[
              ["Edit Hero", "Headline, role & portrait", "profile"],
              ["Add Project", "Create a new case study", "projects/new"],
              ["Add Experience", "Log internship or role", "experience/new"],
              ["Upload Image", "Add assets to Media Library", "media?upload=1"],
            ].map(([title, hint, path], i) => {
              const Icon = [UserPen, FolderPlus, BriefcaseBusiness, ImagePlus][i];
              return (
                <a href={"/admin/" + path} key={path}>
                  <div>
                    {title}
                    <small>{hint}</small>
                  </div>
                  <Icon />
                </a>
              );
            })}
          </div>
        </section>
      </div>
      <div className="split lower">
        <section className="panel">
          <h2 className="subheading">Recent Content Changes</h2>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Content name</th>
                  <th>Content type</th>
                  <th>Updated</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <a href={urlFor(e.kind, e.id)}>{e.work.fields.title}</a>
                    </td>
                    <td>{sections[e.kind][0]}</td>
                    <td>
                      <code>{date(e.updated)}</code>
                    </td>
                    <td>
                      <Status entry={e} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel stack">
          <h2 className="subheading">Content Overview</h2>
          {(["skills", "organizations", "education", "committees", "media"] as const).map((k) => (
            <a className="row" key={k} href={"/admin/" + k}>
              {k === "media" ? "Media Assets" : sections[k][0]}
              <small>{k === "media" ? media.length : sorted(entries, k).length} items</small>
            </a>
          ))}
        </section>
      </div>
    </div>
  );
}
function Actions({ item: e }: { item: Entry }) {
  const { confirm, operate, busy } = useCMS();
  return (
    <div className="buttons">
      <a className="minor" href={urlFor(e.kind, e.id)}>
        Edit
      </a>
      <button
        className="remove"
        disabled={busy}
        onClick={() =>
          confirm({
            title: "Delete “" + e.work.fields.title + "”?",
            description:
              "This permanently deletes the record and its published version. Media files remain in the library.",
            action: "Delete " + singular(e.kind),
            onConfirm: () => operate({ action: "delete", id: e.id, kind: e.kind }, "Deleted."),
          })
        }
      >
        Delete
      </button>
    </div>
  );
}
export function Listing({ kind }: { kind: Kind }) {
  const {
    store: { entries },
    operate,
    busy,
  } = useCMS();
  const all = sorted(entries, kind);
  const [status, filter] = useState("all"),
    [q, search] = useState(""),
    [skill, set] = useState("");
  const items = all.filter(
    (e) =>
      (status === "all" || e.status === status) &&
      Object.values(e.work.fields).join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  const add = kind === "projects" ? "New Project" : "Add " + singular(kind);
  const grid = ["organizations", "expertise", "education", "publications"].includes(kind);
  return (
    <div className="stack">
      <div className="row filters">
        <div className="tabs">
          {["all", "published", "draft", "archived"].map((s) => (
            <button key={s} aria-pressed={status === s} onClick={() => filter(s)}>
              {s} ({s === "all" ? all.length : all.filter((e) => e.status === s).length})
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label="Filter list"
          placeholder="Filter list…"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <a className="primary" href={urlFor(kind) + "/new"}>
          <Plus />
          {add}
        </a>
      </div>
      {kind === "skills" && (
        <form
          className="panel row"
          onSubmit={(e) => {
            e.preventDefault();
            const data = blank(kind, all.length + 1);
            data.fields.title = skill;
            operate({ action: "draft", kind, data }, "Technical skill saved as a draft.", () => set(""));
          }}
        >
          <h2 className="subheading">Technical Stack &amp; Tools</h2>
          <input
            aria-label="New technical skill"
            placeholder="Add new technical skill"
            required
            value={skill}
            onChange={(e) => set(e.target.value)}
          />
          <button className="primary" disabled={busy}>
            Save Skill Draft
          </button>
        </form>
      )}
      {!items.length ? (
        <div className="panel empty">
          <SearchX />
          <h2>No {sections[kind][0].toLowerCase()} match your filter</h2>
          <p>Try another search or clear the active filters.</p>
          <div className="buttons">
            <button
              className="btn"
              onClick={() => {
                filter("all");
                search("");
              }}
            >
              Reset Filters
            </button>
            <a className="primary" href={urlFor(kind) + "/new"}>
              {add}
            </a>
          </div>
        </div>
      ) : kind === "skills" ? (
        <div className="panel grid">
          {["Technical", "Interpersonal", "Tool"].map((c) => (
            <section className="inset" key={c}>
              <h2 className="subheading">{c === "Tool" ? "Software & Tools" : c + " skills"}</h2>
              {items
                .filter((e) => e.work.fields.category === c)
                .map((e) => (
                  <a className="chip" key={e.id} href={urlFor(kind, e.id)}>
                    {e.work.fields.title}
                    {e.status !== "published" ? " · " + e.status : ""}
                  </a>
                ))}
            </section>
          ))}
        </div>
      ) : grid ? (
        <div className={kind === "organizations" ? "grid" : kind === "expertise" ? "split" : "stack"}>
          {items.map((e) => {
            const f = e.work.fields;
            return (
              <section key={e.id} className="panel stack">
                <div className="row">
                  {kind === "education" ? <GraduationCap /> : <Sparkles />}
                  <Status entry={e} />
                </div>
                <h2 className="subheading">{f.organization || f.title}</h2>
                <p>
                  {f.organization
                    ? f.title
                    : [f.major, f.description, f.year, f.venue, f.doi].filter(Boolean).join(" · ")}
                </p>
                <div className="row line">
                  <code>Order · {e.work.order}</code>
                  <Actions item={e} />
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="scroll sheet">
          <table>
            <thead>
              <tr>
                <th>{kind === "experience" ? "Organization" : singular(kind)}</th>
                <th>
                  {kind === "projects" ? "Category" : kind === "certifications" ? "Credential ID" : "Role"}
                </th>
                <th>Updated</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => {
                const f = e.work.fields,
                  src = e.work.gallery[0]?.src || f.logo;
                return (
                  <tr key={e.id}>
                    <td>
                      <a className="item" href={urlFor(kind, e.id)}>
                        {src && <Image loading="eager" unoptimized src={src} width={56} height={42} alt="" />}
                        {kind === "experience" ? f.organization : f.title}
                      </a>
                    </td>
                    <td>{kind === "experience" ? f.title : f.category || f.credential || f.role || "—"}</td>
                    <td>
                      <code>{date(e.updated)}</code>
                    </td>
                    <td>
                      <Status entry={e} />
                    </td>
                    <td>
                      <Actions item={e} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
