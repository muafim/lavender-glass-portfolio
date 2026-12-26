"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { filterProjects } from "@/lib/search";
import type { ProjectCard } from "@/content/schema";
import { ProjectCards } from "./ProjectCards";
import styles from "./Projects.module.css";

export function Archive({ items,base="" }: {base?:string; items: ProjectCard[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const categories = [...new Set(items.map(item => item.category))].sort((a,b) => a.localeCompare(b,"en"));
  useEffect(() => {
    function read() {
      const params = new URLSearchParams(location.search);
      setQuery(params.get("q") ?? "");
      const selected = params.get("category");
      setCategory(items.some(item => item.category === selected) ? selected! : "");
    }
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [items]);

  function update(q: string, filter: string) {
    setQuery(q);
    setCategory(filter);
    const url = new URL(location.href);
    if (q) url.searchParams.set("q", q); else url.searchParams.delete("q");
    if (filter) url.searchParams.set("category", filter); else url.searchParams.delete("category");
    history.replaceState(null, "", url);
  }
  const results = filterProjects(items, query, category);
  if (!items.length) return <div className={styles.panel}><h2>No published projects yet</h2><Link className="glassButton" href={base||"/"}>Return home</Link></div>;
  return <>
    <div className={styles.toolbar}>
      <div role="group" aria-label="Category filters">
        {["",...categories].map(value => <button key={value} type="button"
          aria-pressed={category === value} className={category === value ? "darkButton" : "glassButton"}
          onClick={() => update(query,value)}>{value || "All"}</button>)}
      </div>
      <label className={styles.search}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input type="search" placeholder="Search projects or stack…" aria-label="Search projects or stack" maxLength={100} value={query} onChange={e=>update(e.target.value,category)}/>
      </label>
    </div>
    <span className={styles.count} role="status">{results.length} matching {results.length === 1 ? "project" : "projects"}</span>
    {results.length ? <ProjectCards base={base} items={results}/> : <div className={styles.panel}>
      <h2>No matching projects found</h2>
      <p className={styles.copy}>Try another keyword or clear the selected category.</p>
      <button type="button" className="glassButton" onClick={()=>update("","")}>Reset filters</button>
    </div>}
  </>;
}
