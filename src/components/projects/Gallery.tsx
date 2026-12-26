"use client";
import Image from "next/image";
import { useRef, useState, useSyncExternalStore } from "react";
import type { Project } from "@/content/schema";
import styles from "./Projects.module.css";
import { Icon } from "../Icon";

const subscribe = () => () => {};

export function Gallery({ gallery }: { gallery: Project["gallery"] }) {
  // Keep the server-rendered controls disabled until React can handle the first click.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const image = gallery[index];
  function slide(by: number) {
    setIndex(i => (i + by + gallery.length) % gallery.length);
  }
  function controls() {
    return gallery.length > 1 && <div className={styles.controls}>
      <button className="glassButton" type="button" disabled={!ready} onClick={()=>slide(-1)}>Previous</button>
      <span role="status">{index+1} / {gallery.length}</span>
      <button className="glassButton" type="button" disabled={!ready} onClick={()=>slide(1)}>Next</button>
    </div>;
  }
  return <figure className={styles.gallery} onKeyDown={e=>{
    if (e.key === "ArrowLeft") slide(-1);
    if (e.key === "ArrowRight") slide(1);
  }}>
    <button type="button" disabled={!ready} className={styles.cover} aria-label="Enlarge project image" aria-haspopup="dialog" onClick={event=>{
      event.currentTarget.focus({preventScroll:true});
      dialog.current?.showModal();
    }}>
      <Image src={image.src} alt={image.alt} width={1152} height={648} unoptimized loading="eager" fetchPriority="high"/>
      <span className="glassButton"><Icon name="arrow"/></span>
    </button>
    <figcaption><span>{image.caption||image.alt}</span>{controls()}</figcaption>
    <dialog className={styles.dialog} ref={dialog} aria-label="Project gallery" onClick={e=>{if(e.target===dialog.current)dialog.current.close();}}>
      <div>
        <button className="glassButton" aria-label="Close gallery" onClick={()=>dialog.current?.close()}><Icon name="close"/></button>
        <Image src={image.src} alt={image.alt} width={1152} height={648} unoptimized/>
        {controls()}
      </div>
    </dialog>
  </figure>;
}
