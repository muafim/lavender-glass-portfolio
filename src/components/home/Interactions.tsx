"use client";

import Image from "next/image";
import { useState } from "react";

import { Icon } from "../Icon";
import styles from "./Home.module.css";

export function SkillShelf({tools, skills}: {tools: [string,string][]; skills: { technical:string[]; interpersonal:string[] }}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <section id="skills" tabIndex={-1} aria-labelledby="skills-title" className={styles.plane}>
      <div className={styles.heading}>
        <div>
          <p className="eyebrow">Skills & tools</p>
          <h2 id="skills-title">Tools I Work With</h2>
        </div>
        <button type="button" className="glassButton" aria-controls="tool-list skill-groups"
          aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? "Show fewer skills" : "View all skills"} <Icon name={expanded ? "up" : "down"} size={15} />
        </button>
      </div>
      <ul id="tool-list" className={styles.tools} data-expanded={expanded}>
        {tools.slice(0, expanded ? tools.length : 8).map(([name, icon]) => (
          <li key={name}>{icon === "database" ? <Icon name="database" size={23}/> :
            <Image src={icon === "arcgis" ? "/logos/arcgis.webp" : `/logos/${icon}.svg`} alt="" width={26} height={26} unoptimized/>}{name}</li>
        ))}
      </ul>
      <div id="skill-groups" hidden={!expanded} className={styles.skills}>
        <p>My project work uses Python, R, Looker Studio and Power BI. I’ve also used Excel and SPSS in professional analysis.</p>
        {([["Technical skills",skills.technical],["Interpersonal skills",skills.interpersonal]] as const).map(([heading,items])=>
          <div key={heading}><h3>{heading}</h3><ul>{items.map(item=><li key={item}>{item}</li>)}</ul></div>
        )}
      </div>
    </section>
  );
}
