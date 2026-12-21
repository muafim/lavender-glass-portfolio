"use client";

import Image from "next/image";
import { useId, useState } from "react";
import type { TimelineEntry } from "@/content/home";
import styles from "./Home.module.css";

function CompanyLogo({entry}: {entry: TimelineEntry}) {
  const marks = entry.companyMarks ?? [];
  return <div className={styles.companyLogo} role="group" aria-label={`Organization marks for ${entry.organization}`} data-logo-count={marks.length}>
    {marks.map((mark, index) => mark.kind === "image" ?
      <Image key={mark.src} src={mark.src} alt={mark.alt} width={42} height={42} unoptimized data-logo-image /> :
      <span key={`${mark.value}-${index}`} className={styles.companyInitials} data-logo-fallback="true" role="img" aria-label={mark.label}>{mark.value}</span>)}
  </div>;
}

export function ExperienceTimeline({entries: sourceEntries}: {entries: TimelineEntry[]}) {
  const entries = sourceEntries;
  const [expanded, setExpanded] = useState(false);
  const listId = `experience-list-${useId().replaceAll(":", "")}`;
  const shownEntries = expanded ? entries : entries.slice(0, 3);

  return <section id="experience" tabIndex={-1} className={styles.plane} aria-labelledby="experience-title" data-experience-count={entries.length}>
    <p className="eyebrow">Professional journey</p>
    <h2 id="experience-title">Work Experience</h2>
    <div className={styles.experienceList} id={listId}>
      {shownEntries.map((entry, index) => <article className={styles.experienceItem} key={`${entry.organization}-${entry.title}-${entry.period}`} data-experience={index + 1}>
        <CompanyLogo entry={entry}/>
        <div className={styles.experienceBody}>
          <h3 className={styles.experienceTitle}>{entry.title}</h3>
          {entry.organization && <p className={styles.experienceOrganization}>{entry.organization}</p>}
          <p className={styles.experienceMeta}>
            {entry.period && <span>{entry.period}</span>}
            {entry.location && <><span aria-hidden="true">·</span><span>{entry.location}</span></>}
            {entry.employmentType && <span className={styles.experienceType}>{entry.employmentType}</span>}
          </p>
          {entry.team && <p className={styles.experienceTeam}>{entry.team}</p>}
          {entry.project && <p className={styles.experienceProject}><strong>{entry.projectLabel ?? "Project"}</strong>{entry.project}</p>}
          {entry.responsibilities && <details className={styles.experienceDetails}>
            <summary>Responsibilities &amp; impact <span className={styles.experienceScreenReader}> for {entry.title} at {entry.organization}</span><span aria-hidden="true">{entry.responsibilities.length}</span></summary>
            <div className={styles.experiencePanel}><div className={styles.experiencePanelInner}>
              <ul>{entry.responsibilities.map((responsibility, itemIndex) => <li key={itemIndex}>{responsibility}</li>)}</ul>
            </div></div>
          </details>}
          {entry.detail && <p className={styles.experienceSummary}>{entry.detail}</p>}
        </div>
      </article>)}
    </div>
    {entries.length > 3 && <button className={`glassButton ${styles.experienceToggle}`} type="button" aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded(value => !value)}>
      {expanded ? "Show Fewer Experiences" : "View All Experiences"}
    </button>}
  </section>;
}
