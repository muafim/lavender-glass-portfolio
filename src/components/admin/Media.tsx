"use client";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { Upload, FileText, LayoutGrid, List, Trash2 } from "lucide-react";
import { categories, usage, type Asset } from "@/cms/model";
import { Feedback, Modal, useCMS } from "./shared";
export function Thumb({ asset: a, eager = false }: { asset: Asset; eager?: boolean }) {
  return a.type === "application/pdf" ? (
    <FileText />
  ) : (
    <Image loading={eager ? "eager" : "lazy"} src={a.src} alt={a.alt} width={360} height={218} unoptimized />
  );
}
type Picker = { pick?: (a: Asset) => void; format?: string };
export function MediaLibrary({ pick, format }: Picker) {
  const { store } = useCMS();
  const params = useSearchParams();
  const [query, search] = useState(""),
    [category, filter] = useState(""),
    [type, setType] = useState(""),
    [list, layout] = useState(false),
    [select, show] = useState<string | undefined>(!pick && params.has("upload") ? "new" : undefined);
  const matches = store.media.filter(
    (a) =>
      (!category || a.category === category) &&
      (!type || a.type.startsWith(type)) &&
      (!format || format === "file" || (format === "document") === (a.type === "application/pdf")) &&
      [a.name, a.alt, a.caption].join(" ").toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div className="stack">
      <div className="row filters">
        <input
          type="search"
          aria-label="Search media"
          placeholder="Search media…"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select value={category} aria-label="Media category" onChange={(e) => filter(e.target.value)}>
          <option value="">All assets ({store.media.length})</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        {(!format || format === "file") && (
          <select aria-label="File type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            <option value="image/">Images</option>
            <option value="application/pdf">PDF</option>
          </select>
        )}
        <button className="icon" aria-label={list ? "Grid view" : "List view"} onClick={() => layout(!list)}>
          {list ? <LayoutGrid /> : <List />}
        </button>
        <button type="button" className="primary" onClick={() => show("new")}>
          <Upload />
          Upload Media
        </button>
      </div>
      <div className={list ? "stack library list" : "grid library"}>
        {matches.map((a, i) => (
          <button
            type="button"
            key={a.id}
            className="panel asset"
            onClick={() => (pick ? pick(a) : show(a.id))}
          >
            <Thumb asset={a} eager={i < 6} />
            <span>
              {a.name}
              <small>
                {a.category} · {Math.ceil(a.size / 1024)} KB · {usage(store.entries, a.src).length} uses
              </small>
            </span>
          </button>
        ))}
      </div>
      {!matches.length && <p className="panel">No matching assets. Try another category or search.</p>}
      {select && (
        <AssetForm
          old={store.media.find((a) => a.id === select)}
          format={format}
          close={() => show(undefined)}
          pick={pick}
        />
      )}
    </div>
  );
}
function AssetForm({ old, close, format, pick }: Picker & { old?: Asset; close: () => void }) {
  const { store, remote, operate, busy, confirm, failure } = useCMS();
  const [file, setFile] = useState<File>(),
    [error, fail] = useState(""),
    [edited, dirty] = useState(false);
  const refs = old ? usage(store.entries, old.src) : [];
  function cancel() {
    if (edited)
      confirm({
        title: "Discard unsaved changes?",
        description: "Your media changes have not been saved.",
        action: "Discard Changes",
        onConfirm: close,
      });
    else close();
  }
  function choose(f?: File) {
    if (!f) return;
    if (
      f.size > (remote ? 4194304 : 10485760) ||
      (format === "image" && f.type === "application/pdf") ||
      (format === "document" && f.type !== "application/pdf")
    ) {
      fail("Check the file type and size.");
      return;
    }
    dirty(true);
    setFile(f);
    fail("");
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    fail("");
    const form = new FormData(e.currentTarget);
    if (!file && !old) {
      fail("Choose a file first.");
      return;
    }
    if (file) {
      form.set("file", file);
      if (old) form.set("replace", old.id);
    }
    const body = file ? form : { action: "metadata", id: old?.id, meta: Object.fromEntries(form) };
    await operate(
      body,
      old && file ? "Replacement saved. Publish affected drafts to update the website." : "Media saved.",
      (id, updated) => {
        close();
        pick?.(updated.media.find((a) => a.id === id)!);
      },
    );
  }
  return (
    <Modal title={old ? "Asset details" : "Media Upload & Picker"} close={cancel} variant="wide">
      <form className="stack" onSubmit={submit} onChange={() => dirty(true)}>
        <div className="split">
          <div className="stack">
            {old && (
              <div className="asset">
                <Thumb asset={old} />
                <h3>{old.name}</h3>
              </div>
            )}
            <label
              className="drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                choose(e.dataTransfer.files[0]);
              }}
            >
              <Upload />
              <b>{file?.name || (old ? "Replace file" : "Drop a file or browse")}</b>
              <small>JPEG, PNG, WebP or PDF · up to {remote ? 4 : 10} MB</small>
              <input
                type="file"
                aria-label="Choose file"
                accept={
                  format === "document"
                    ? ".pdf"
                    : format === "image"
                      ? ".png,.jpg,.jpeg,.webp"
                      : ".png,.jpg,.jpeg,.webp,.pdf"
                }
                onChange={(e) => choose(e.target.files?.[0])}
              />
            </label>
            {file && (
              <small>
                {Math.ceil(file.size / 1024)} KB · {file.type}
              </small>
            )}
          </div>
          <div className="stack">
            <label>
              Category
              <select name="category" defaultValue={old?.category || "Website"}>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Alt text
              <input name="alt" defaultValue={old?.alt} />
            </label>
            <label>
              Caption
              <textarea name="caption" defaultValue={old?.caption} />
            </label>
            {old && (
              <>
                <a href={old.src} target="_blank" rel="noopener">
                  Open original file
                </a>
                <p>
                  {refs.length
                    ? "Used by " +
                      refs
                        .map((e) => e.work.fields.title + (e.live ? " (has live version)" : ""))
                        .join(", ") +
                      ". Remove references before deleting. Replacements update drafts only."
                    : "No current references."}
                </p>
                {old.original ? (
                  <small>Original files are preserved.</small>
                ) : (
                  <button
                    type="button"
                    disabled={busy || !!refs.length}
                    className="remove"
                    onClick={() =>
                      confirm({
                        title: "Delete this file?",
                        description: old.name + " will be permanently removed.",
                        action: "Delete File",
                        onConfirm: () => operate({ action: "remove", id: old.id }, "File deleted.", close),
                      })
                    }
                  >
                    <Trash2 />
                    Delete File
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        <Feedback error={error || failure} />
        <div className="actions">
          <button type="button" className="btn" onClick={cancel}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : pick ? "Upload & Select" : old ? "Save Changes" : "Upload"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
