"use client";

import { createContext, useContext, useRef, useState } from "react";

import { Icon } from "./Icon";
import styles from "./Preview.module.css";

const previewTitles = { cv: "Download CV", github: "GitHub", linkedin: "LinkedIn", email: "Email" };
type Destination = keyof typeof previewTitles;
const OpenPreview = createContext<(id: Destination) => void>(() => {});

export function PreviewProvider({ children }: { children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [id, setId] = useState<Destination>("cv");
  function open(next: Destination) {
    setId(next);
    dialog.current?.showModal();
  }
  const message = id === "cv"
    ? "The downloadable CV will be available when the approved PDF is supplied."
    : "Contact details and professional links are awaiting confirmation.";

  return (
    <OpenPreview.Provider value={open}>
      {children}
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="preview-title" aria-describedby="preview-message"
        onClick={event => { if (event.target === dialog.current) dialog.current?.close(); }}>
        <div>
          <span className="eyebrow">Portfolio preview</span>
          <h2 id="preview-title">{previewTitles[id]}</h2>
          <p id="preview-message">{message}</p>
          <button className="glassButton" onClick={() => dialog.current?.close()} aria-label="Close preview"><Icon name="close" /></button>
        </div>
      </dialog>
    </OpenPreview.Provider>
  );
}

export function DestinationLink({ id, url, children, className }: {
  id: Destination; url: string | null; children: React.ReactNode; className?: string;
}) {
  const open = useContext(OpenPreview);
  if (url) return <a href={url} download={id === "cv" || undefined} className={className}>{children}</a>;
  return <button type="button" className={className} aria-haspopup="dialog" onClick={event => {
    event.currentTarget.focus({preventScroll:true});
    open(id);
  }}>{children}</button>;
}
