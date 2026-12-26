"use client";

import Image from "next/image"
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import styles from "./Navigation.module.css";

const sections = [
  ["home","Home"], ["about","About"], ["skills","Skills"],
  ["projects","Projects"], ["experience","Experience"], ["contact","Contact"],
] as const;
type Section = typeof sections[number][0];

export function Navigation({ profile, limited = false,base="" }: {base?:string; limited?: boolean; profile: {name:string; role:string;logo?:string;contact?:boolean} }) {
  const path = usePathname();
  const home = path === "/" || path===base;
  const href = (id: Section) => home ? "#" + id : id === "projects" ? base+"/projects" : limited ? base+"/" : (base||"/")+"#" + id;
  const [expanded, setExpanded] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState<Section>(home ? "home" : "projects");
  const toggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  function dismiss() {
    if (expanded) toggle.current?.focus();
    setExpanded(false);
  }
  useEffect(() => {
    // Measure live targets on each scroll, including after delayed layout and hash restoration.
    const nodes = sections.map(([id]) => ({ id, element: document.getElementById(id) }));
    const sync = () => {
      setScrolled(window.scrollY > 8);
      if (!home) return;
      const edge = (header.current?.getBoundingClientRect().bottom ?? 80) + 36;
      const bottom = document.documentElement.scrollHeight - window.innerHeight - window.scrollY < 4;
      const current = nodes.filter(({ element }) => element && element.getBoundingClientRect().top <= edge).at(-1);
      setActive(bottom && profile.contact!==false && window.scrollY > 0 ? "contact" : current?.id ?? "home");
    };
    const events = ["scroll", "resize", "hashchange", "pageshow"];
    events.forEach(name => window.addEventListener(name, sync, {passive: true}));
    const observer = new ResizeObserver(sync);
    observer.observe(document.body);
    sync();
    return () => {
      observer.disconnect();
      events.forEach(name => window.removeEventListener(name, sync));
    };
  }, [home,profile.contact]);
  useEffect(() => {
    if (!expanded) return;
    const outside = (event: Event) => {
      if (!header.current?.contains(event.target as Node)) setExpanded(false);
    };
    const wide = window.matchMedia("(min-width: 760px)");
    const collapse = () => setExpanded(false);
    wide.addEventListener("change", collapse);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      wide.removeEventListener("change", collapse);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [expanded]);

  return (
    <header className={styles.header} ref={header} data-scrolled={scrolled} data-active={active}
      onKeyDown={event => { if (event.key === "Escape") dismiss(); }}>
      <nav className={styles.shell} aria-label="Main">
        <a className={styles.brand} href={href("home")} onClick={() => setExpanded(false)}>
          {profile.logo?<Image className={styles.mark} unoptimized width={40} height={40} src={profile.logo} alt=""/>:<svg className={styles.mark} viewBox="0 0 40 40" fill="none" aria-hidden="true">
            <path d="M6 10v20M17 10 7 20l10 10M18 10l4 20 5-12 4 12 4-20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>}
          <span>{profile.name}<small>{profile.role}</small></span>
        </a>
        <button ref={toggle} aria-expanded={expanded} aria-label={expanded ? "Close menu" : "Open menu"}
          aria-controls="nav-items" onKeyDown={event => {
            if (expanded && !event.shiftKey && (event.key === "Tab" || event.key === "ArrowDown")) {
              const first = header.current?.querySelector<HTMLAnchorElement>("#nav-items a");
              if (first) {
                event.preventDefault();
                first.focus();
              }
            }
          }} className={`glassButton ${styles.toggle}`} onClick={event => {
            // Pointer activation in WebKit does not focus the disclosure by default.
            event.currentTarget.focus({preventScroll:true});
            setExpanded(!expanded);
          }}>
          <Icon name={expanded ? "close" : "menu"} size={21} />
        </button>
        <div className={styles.items} id="nav-items" data-open={expanded}>
          {sections.filter(([id]) => (!limited || id === "home" || id === "projects")&&(profile.contact!==false||id!=="contact")).map(([id,label]) => (
            <a key={id} tabIndex={expanded ? 0 : undefined} href={href(id)} aria-current={active === id ? (home ? "location" : "page") : undefined}
              onClick={dismiss}>{label}</a>
          ))}
        </div>
        {!limited && profile.contact!==false && <a href={href("contact")} className={`glassButton ${styles.talk}`}>
          Let’s Talk <Icon name="arrow" size={16} />
        </a>}
      </nav>
    </header>
  );
}
