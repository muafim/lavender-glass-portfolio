import { timelineEntry, visible } from "@/content/schema";
import { preview } from "@/content/mode";
import { committees, publications, type JourneyGroup } from "@/content/home";
import { Icon } from "../Icon";
import styles from "./Home.module.css";
import { ExperienceTimeline } from "./ExperienceTimeline";

export function Timeline({group}: {group: JourneyGroup}) {
  const entries = timelineEntry.array().parse(group.entries).filter(e => visible(e.status, preview));
  if (group.id === "experience") return <ExperienceTimeline entries={entries}/>;
  const expandable = group.id === "organizations";
  return (
    <section id={group.id} tabIndex={-1} className={styles.plane} aria-labelledby={group.id + "-title"}>
      <p className="eyebrow">{group.label}</p>
      <h2 id={group.id + "-title"}>{group.title}</h2>
      {entries.map(entry => {
        const title = <span><strong>{entry.title}</strong>
          {entry.organization && <span>{entry.organization}</span>}
          {entry.period && <small>{entry.period}</small>}</span>;
        const key = entry.title + entry.organization;
        return expandable ? <details className={styles.disclosure} key={key}>
          <summary>{title}</summary>
          <p>{entry.detail}</p>
        </details> : <article className={styles.entry} key={key}>
          <Icon name={group.id === "education" ? "school" : "award"}/>
          <div>{title}<p>{entry.detail}</p></div>
        </article>;
      })}
      {group.id === "education" && <section id="publications" className={styles.publications}>
        <h3>Publications</h3>
        {publications.map(item=><article key={item.title}>
          <small>{item.period}</small>
          <h4>{item.title}</h4>
          <p>{item.identifier}</p>
          <a href={item.url}>{item.label} <Icon name="arrow" size={14}/></a>
        </article>)}
      </section>}
      {group.id === "organizations" && <details className={styles.disclosure} id="committees">
        <summary><strong>Committees & events ({committees.length})</strong></summary>
        <ul>{committees.map(([name,role,dates])=><li key={name}><strong>{name}</strong><span>{role}</span><small>{dates}</small></li>)}</ul>
      </details>}
    </section>
  );
}
