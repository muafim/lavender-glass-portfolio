"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import Image from "next/image";
import { ArrowUp, ArrowDown, Plus, Trash2, Images } from "lucide-react";
import {
  sections,
  projectLinkFields,
  projectSectionKeys,
  missingGalleryImages,
  fields,
  single,
  sorted,
  blank,
  urlFor,
  portrait,
  type Field,
  type Kind,
  type Asset,
  type Content,
} from "@/cms/model";
import { PortraitStage } from "@/components/PortraitStage";
import { Modal, Status, useCMS } from "./shared";
import { MediaLibrary, Thumb } from "./Media";

export function Editor({ kind, id }: { kind: Kind; id?: string }) {
  const { store, remote, operate, busy, confirm, dirty, navigate, leave } = useCMS();
  const rows = sorted(store.entries, kind);
  const entry = single(kind) ? rows[0] : rows.find((e) => e.id === id);
  const [data, change] = useState<Content>(
    () => entry?.work ?? blank(kind, Math.max(0, ...rows.map((e) => e.work.order)) + 1),
  );
  const [picker, select] = useState<{ key: string; format: string; index?: number }>(),
    [gallery, tab] = useState(false);
  const { fields: f, gallery: slides } = data;
  const removals = useRef({ gallery: [] as string[], sections: new Set<string>() });
  const project = kind === "projects",
    profile = kind === "profile",
    settings = kind === "settings";
  const target = single(kind) ? "/admin" : urlFor(kind);
  const asset = (src: string) => store.media.find((a) => a.src === src);
  const set = (patch: Partial<Content>) => {
    dirty(true);
    change({ ...data, ...patch });
  };
  const field = (key: string, value: string) => {
    if (project && entry?.work.fields[key] && projectSectionKeys.includes(key)) {
      if (value.trim()) removals.current.sections.delete(key);
      else removals.current.sections.add(key);
    }
    set({ fields: { ...f, [key]: value, ...(key === "ongoing" && value ? { end: "" } : {}) } });
  };
  // Only explicit remove/replace picker actions record permission. A save
  // must never infer permission from a shortened submission.
  function editGallery(next: Content["gallery"], index: number) {
    const approved = [...removals.current.gallery];
    if (slides[index]) approved.push(slides[index].src);
    removals.current.gallery = missingGalleryImages(entry?.work.gallery ?? [], next).filter((src) => {
      const i = approved.indexOf(src);
      if (i < 0) return false;
      approved.splice(i, 1);
      return true;
    });
    set({ gallery: next });
  }
  function pick(a: Asset) {
    if (!picker) return;
    const { index, key } = picker;
    if (index !== undefined) {
      const next = slides.slice();
      next[index] = { src: a.src, alt: a.alt, caption: a.caption };
      editGallery(next, index);
    } else if (key === "photo")
      set({ fields: { ...f, photo: a.src, alt: a.alt, x: "50", y: "50", zoom: "100" } });
    else field(key, a.src);
    select(undefined);
  }
  function save(action: "draft" | "publish") {
    const { gallery: removed, sections: cleared } = removals.current;
    const removeChildren = removed.length || cleared.size ? { gallery: removed, sections: [...cleared] } : undefined;
    const submit = () =>
      operate(
        { action, data, id: entry?.id, kind, removeChildren },
        action === "draft" ? "Draft saved." : remote ? "Published." : "Published locally.",
        (saved, next) => {
          change(next.entries.find((e) => e.id === saved)!.work);
          removals.current = { gallery: [], sections: new Set() };
          dirty(false);
          if (!entry) leave(urlFor(kind, saved));
        },
      );
    if (action === "publish" && profile && f.photo !== entry?.live?.fields.photo)
      confirm({
        title: "Publish this portrait?",
        description:
          "Confirm the crop and glass frame in the private preview at desktop and mobile sizes before replacing the live image.",
        action: "Publish Portrait",
        onConfirm: submit,
      });
    else if (action === "publish" && project && entry?.live && entry.live.fields.slug !== f.slug)
      confirm({
        title: "Change the project URL?",
        description: "Visitors to the old address will be redirected to /projects/" + f.slug + ".",
        action: "Publish & Redirect",
        onConfirm: submit,
      });
    else submit();
  }
  function control([key, label, type, required]: Field) {
    const common = {
      value: f[key] || "",
      onChange: (e: { target: { value: string } }) => field(key, e.target.value),
    };
    if (["file", "image", "document"].includes(String(type))) {
      const a = asset(f[key]);
      return (
        <div key={key} className="mediaField">
          <b>{label}</b>
          {a && <Thumb asset={a} />}
          <div className="buttons">
            <button className="btn" type="button" onClick={() => select({ key, format: String(type) })}>
              <Images />
              {a ? "Change " : "Select "}
              {label.toLowerCase()}
            </button>
            {a && !required && (
              <button type="button" className="remove" onClick={() => field(key, "")}>
                Remove
              </button>
            )}
          </div>
        </div>
      );
    }
    if (type === "check")
      return (
        <label key={key} className="check">
          <input
            type="checkbox"
            checked={!!f[key]}
            onChange={(e) => field(key, e.target.checked ? "yes" : "")}
          />
          {label}
        </label>
      );
    return (
      <label key={key} className={type === "area" || type === "links" ? "full" : ""}>
        {label}
        {required ? " *" : ""}
        {Array.isArray(type) ? (
          <select {...common}>
            {type.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        ) : type === "area" || type === "links" ? (
          <textarea {...common} rows={key === "bio" ? 6 : 4} />
        ) : type === "range" ? (
          <>
            <input {...common} type="range" min={key === "zoom" ? 50 : 0} max={key === "zoom" ? 250 : 100} />
            <small>{f[key]}%</small>
          </>
        ) : (
          <input
            {...common}
            readOnly={kind === "contact" && key === "email"}
            disabled={key === "end" && !!f.ongoing}
            type={
              type === "github" ? "url" :
              ["month", "date", "color", "number", "email", "url"].includes(String(type))
                ? String(type)
                : "text"
            }
            step={type === "number" ? "any" : undefined}
          />
        )}
      </label>
    );
  }
  function move(index: number, delta: number) {
    const next = slides.slice();
    next.splice(index + delta, 0, ...next.splice(index, 1));
    set({ gallery: next });
  }
  const openGallery = (index: number) => select({ key: "gallery", format: "image", index });
  const tools = (
    <div className="actions">
      <button type="button" className="btn" onClick={() => navigate(target)}>
        Cancel
      </button>
      <button type="button" className="btn" disabled={busy} onClick={() => save("draft")}>
        Save as Draft
      </button>
      <button type="button" className="primary" disabled={busy} onClick={() => save("publish")}>
        {busy ? "Saving…" : "Save & Publish"}
      </button>
    </div>
  );
  const previewPath = "/admin/preview" + (project && entry ? "?slug=" + entry.work.fields.slug : "");
  const studio = asset(portrait);
  return (
    <div className="stack">
      {project && (
        <div className="tabs line">
          <button aria-pressed={!gallery} onClick={() => tab(false)}>
            Case Study Details
          </button>
          <button aria-pressed={gallery} onClick={() => tab(true)}>
            Gallery &amp; Links
          </button>
        </div>
      )}
      <div className={!gallery && (project || profile || settings) ? "editor" : "stack"}>
        <section className="panel stack">
          <div className="row">
            <h2 className="subheading">
              {gallery
                ? "Project Screenshots"
                : profile
                  ? "Hero Section Details"
                  : kind === "about"
                    ? "Biography & Highlights"
                    : kind === "contact"
                      ? "Public Availability"
                      : sections[kind][0]}
            </h2>
            {entry && <Status entry={entry} />}
          </div>
          {gallery && (
            <>
              <p>The first image is the cover. Use the arrows to reorder images.</p>
              <div className="grid gallery">
                {slides.map((slide, i) => (
                  <div key={i} className="inset stack">
                    <Image
                      loading="eager"
                      src={slide.src}
                      alt={slide.alt}
                      unoptimized
                      width={300}
                      height={160}
                    />
                    <button className="btn" onClick={() => openGallery(i)}>
                      Change image
                    </button>
                    {(["alt", "caption"] as const).map((key) => (
                      <label key={key}>
                        {key === "alt" ? "Alt text" : "Caption"}
                        <input
                          value={slide[key]}
                          onChange={(e) =>
                            set({
                              gallery: slides.map((s, j) => (i === j ? { ...s, [key]: e.target.value } : s)),
                            })
                          }
                        />
                      </label>
                    ))}
                    <div className="buttons">
                      <button
                        className="icon"
                        aria-label="Move earlier"
                        disabled={!i}
                        onClick={() => move(i, -1)}
                      >
                        <ArrowUp />
                      </button>
                      <button
                        className="icon"
                        aria-label="Move later"
                        disabled={i === slides.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        <ArrowDown />
                      </button>
                      <button
                        className="icon remove"
                        aria-label="Remove image"
                        onClick={() => editGallery(slides.filter((_, j) => i !== j), i)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <button className="btn" onClick={() => openGallery(slides.length)}>
                <Plus />
                Add Screenshot
              </button>
            </>
          )}
          {project && gallery && (
            <div>
              <h2 className="subheading">Project Links</h2>
              <small>Optional · Use HTTP or HTTPS. Clear a field and publish to remove its button.</small>
            </div>
          )}
          <div className="formGrid">
            {fields(kind)
              .filter(([key]) => !project || gallery === projectLinkFields.some(([link]) => link === key))
              .map(control)}
            {!single(kind) && !gallery && (
              <label>
                Display order
                <input
                  type="number"
                  min={1}
                  max={99999}
                  value={data.order}
                  onChange={(e) => set({ order: Number(e.target.value) })}
                />
              </label>
            )}
          </div>
          {profile && (
            <Link prefetch={false} className="btn" href="/admin/contact">
              Edit social links
            </Link>
          )}
          <small>* Required to publish. Saving a draft keeps the current public version.</small>
          {tools}
        </section>
        {profile && (
          <aside className="panel stack live" aria-label="Content preview">
            <div className="row">
              <span className="label">Live hero preview</span>
            </div>
            <div className="inset">
              <PortraitStage profile={f} />
              <span className="tag">{f.role}</span>
              <h3>{f.title}</h3>
              <p>{f.bio}</p>
            </div>
            {studio && f.photo !== portrait && (
              <button
                className="btn"
                onClick={() =>
                  set({ fields: { ...f, photo: portrait, alt: studio.alt, x: "50", y: "50", zoom: "100" } })
                }
              >
                <Thumb asset={studio} />
                Use studio portrait
              </button>
            )}
            <small>
              Save a draft to check the full layout. Use a transparent cutout for custom portraits.
            </small>
          </aside>
        )}
        {settings && (
          <aside className="panel stack live" aria-label="Content preview">
            <span className="label">Social share preview</span>
            {f.shareImage && (
              <Image loading="eager" unoptimized src={f.shareImage} width={400} height={210} alt="" />
            )}
            <small>{f.canonical}</small>
            <h3>{f.shareTitle || f.seoTitle || f.title}</h3>
            <p>{f.shareDescription || f.meta}</p>
          </aside>
        )}
        {project && !gallery && (
          <aside className="panel stack live" aria-label="Content preview">
            <h3>Cover Thumbnail</h3>
            {slides[0] && (
              <Image
                loading="eager"
                unoptimized
                src={slides[0].src}
                alt={slides[0].alt}
                width={400}
                height={225}
              />
            )}
            <button className="btn" onClick={() => openGallery(0)}>
              {slides.length ? "Change" : "Select"} Cover Image
            </button>
            {slides[0] && (
              <label>
                Cover alt text
                <input
                  value={slides[0].alt}
                  onChange={(e) =>
                    set({ gallery: [{ ...slides[0], alt: e.target.value }, ...slides.slice(1)] })
                  }
                />
              </label>
            )}
          </aside>
        )}
      </div>
      {entry && (
        <div className="panel row">
          {entry.status !== "archived" && (
            <a className="btn" href={previewPath} target="_blank" rel="noopener">
              Preview saved version
            </a>
          )}
          {!single(kind) && (
            <div className="buttons">
              <button
                disabled={busy}
                className="btn"
                onClick={() =>
                  operate({ action: "duplicate", kind, id }, "Draft duplicated.", (newId) =>
                    navigate(urlFor(kind, newId)),
                  )
                }
              >
                Duplicate
              </button>
              {entry.status !== "archived" && (
                <button
                  disabled={busy}
                  className="btn"
                  onClick={() =>
                    confirm({
                      title: "Archive this entry?",
                      description: "This removes the public version and keeps the last saved content.",
                      action: "Archive",
                      onConfirm: () =>
                        operate({ action: "archive", kind, id }, "Archived.", () => leave(target)),
                    })
                  }
                >
                  Archive
                </button>
              )}
              <button
                disabled={busy}
                className="remove"
                onClick={() =>
                  confirm({
                    title: "Delete “" + entry.work.fields.title + "”?",
                    description: "This permanently removes both versions.",
                    action: "Delete",
                    onConfirm: () => operate({ action: "delete", kind, id }, "Deleted.", () => leave(target)),
                  })
                }
              >
                Delete
              </button>
            </div>
          )}
        </div>
      )}
      {picker && (
        <Modal title="Select from Media Library" close={() => select(undefined)} variant="wide">
          <MediaLibrary pick={pick} format={picker.format} />
        </Modal>
      )}
    </div>
  );
}
