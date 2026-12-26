import Image from "next/image";
import { period, type Site } from "@/cms/site";
import { lines } from "@/cms/model";
import { Icon } from "../Icon";
import styles from "./Home.module.css";
import { ExperienceTimeline } from "./ExperienceTimeline";

function mark(src: string) {
  return src ? (
    <Image unoptimized width={45} height={45} style={{ objectFit: "contain" }} src={src} alt="" />
  ) : null;
}
export function Timeline({ data }: { data: Site }) {
  const { list } = data;
  const committees = list("committees");
  return (
    <>
      <ExperienceTimeline entries={data.experience} />
      <section className={styles.plane} id="education" tabIndex={-1} aria-labelledby="education-title">
        <p className="eyebrow">Academic background</p>
        <h2 id="education-title">Education</h2>
        {list("education").map(({ id, fields: f }) => (
          <article key={id} className={styles.entry}>
            {mark(f.logo) ?? <Icon name="school" />}
            <div>
              <span>
                <strong>{[f.degree, f.major].filter(Boolean).join(" · ") || f.title}</strong>
                {(f.degree || f.major) && <span>{f.title}</span>}
                <small>{period(f)}</small>
              </span>
              <p>
                {[f.gpa && "GPA " + f.gpa + (f.scale ? " / " + f.scale : ""), f.honors]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {f.coursework && <p>{f.coursework}</p>}
              {f.url ? <a href={f.url}>{f.thesis || "View thesis"}</a> : f.thesis}
              {f.description && <p>{f.description}</p>}
            </div>
          </article>
        ))}
        <section id="publications" className={styles.publications}>
          <h3>Publications</h3>
          {list("publications").map(({ id, fields: f }) => (
            <article key={id}>
              {mark(f.cover)}
              <small>{[f.year, f.role, f.type].filter(Boolean).join(" · ")}</small>
              <h4>{f.title}</h4>
              <p>
                {[f.authors, f.venue, f.doi && "DOI " + f.doi, f.isbn && "ISBN " + f.isbn]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {f.abstract && <p>{f.abstract}</p>}
              {f.url && (
                <a href={f.url}>
                  {f.label || "View publication"} <Icon name="arrow" size={14} />
                </a>
              )}
            </article>
          ))}
        </section>
      </section>
      <section
        className={styles.plane}
        id="organizations"
        tabIndex={-1}
        aria-labelledby="organizations-title"
      >
        <p className="eyebrow">Leadership &amp; service</p>
        <h2 id="organizations-title">Organizational Experience</h2>
        {list("organizations").map(({ id, fields: f }) => (
          <details key={id} className={styles.disclosure}>
            <summary>
              {mark(f.logo)}
              <span style={{ flex: 1 }}>
                <strong>{f.title}</strong>
                <span>{f.organization}</span>
                <small>{period(f)}</small>
              </span>
            </summary>
            {lines([f.description, f.responsibilities, f.achievements].join("\n")).map((v, i) => (
              <p key={i}>{v}</p>
            ))}
          </details>
        ))}
        {committees.length > 0 && (
          <details className={styles.disclosure} id="committees">
            <summary>
              <strong>Committees &amp; events ({committees.length})</strong>
            </summary>
            <ul>
              {committees.map(({ id, fields: f }) => (
                <li key={id}>
                  <strong>{f.title}</strong>
                  <span>{[f.role, f.organization].filter(Boolean).join(" · ")}</span>
                  <small>{f.period}</small>
                  {f.description && <p>{f.description}</p>}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
      <section
        className={styles.plane}
        id="certifications"
        tabIndex={-1}
        aria-labelledby="certifications-title"
      >
        <p className="eyebrow">Credentials</p>
        <h2 id="certifications-title">Courses &amp; Certifications</h2>
        {list("certifications").map(({ id, fields: f }) => (
          <article key={id} className={styles.entry}>
            <Icon name="award" />
            <div>
              <strong>{f.title}</strong>
              <p>{f.issuer}</p>
              <small>
                {[f.issue, f.expires && "Expires " + f.expires, f.credential].filter(Boolean).join(" · ")}
              </small>
              {f.description && <p>{f.description}</p>}
              {f.url && <a href={f.url}>Verify credential</a>}{" "}
              {f.document && <a href={f.document}>View certificate</a>}
            </div>
          </article>
        ))}
      </section>
    </>
  );
}
