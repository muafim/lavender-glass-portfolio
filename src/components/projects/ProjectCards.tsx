import Image from "next/image";
import type { ProjectCard } from "@/content/schema";
import { Icon } from "../Icon";
import styles from "./Projects.module.css";

export function Tags({stack}: {stack:string[]}) {
  return <ul aria-label="Technology stack" className={styles.tags}>{stack.map(tag => <li key={tag}>{tag}</li>)}</ul>;
}

export function ProjectCards({ items,base="" }: {base?:string; items: ProjectCard[] }) {
  return <div className={styles.grid}>
    {items.map((item,index) => <a className={styles.card} key={item.slug} href={base+"/projects/" + item.slug}>
      <Image src={item.cover.src} alt={item.cover.alt} width={1152} height={643} loading={index === 0 ? "eager" : "lazy"} unoptimized/>
      <div>
        <p className="eyebrow">{item.category}{item.status === "preview" && " · Preview"}</p>
        <h2>{item.name}</h2>
        <p className={styles.copy}>{item.summary}</p>
      </div>
      <div className={styles.tail}><Tags stack={item.stack}/><Icon name="arrow"/></div>
    </a>)}
  </div>;
}
