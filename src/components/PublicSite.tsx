import Link from "next/link";
import { Navigation } from "./Navigation";
import { Hero } from "./Hero";
import { PortfolioSections } from "./home/PortfolioSections";
import { Footer } from "./home/Footer";
import { Archive } from "./projects/Archive";
import { Gallery } from "./projects/Gallery";
import { ProjectCards, Tags } from "./projects/ProjectCards";
import { card } from "@/content/projects";
import { StructuredData } from "@/lib/seo";
import type { Site } from "@/cms/site";
import styles from "./projects/Projects.module.css";

export function Homepage({ data }: { data: Site }) {
  return (
    <>
      <link
        rel="preload"
        as="image"
        media="(max-width: 560px) and (max-resolution: 2.25dppx)"
        href="/images/compact/glass-front.webp"
        fetchPriority="high"
      />
      <a className="skip" href="#home">
        Skip to content
      </a>
      <Navigation profile={data.identity} base={data.base} />
      <main id="home" tabIndex={-1}>
        <Hero data={data} />
        <PortfolioSections data={data} />
      </main>
      <Footer data={data} />
    </>
  );
}
export function ProjectsShell({ data, children }: { data: Site; children: React.ReactNode }) {
  return (
    <>
      <a href="#top" className="skip">
        Skip to content
      </a>
      <Navigation profile={data.identity} base={data.base} />
      <main id="top" tabIndex={-1}>
        {children}
      </main>
      <Footer data={data} projectPage />
    </>
  );
}
export function Listing({ data }: { data: Site }) {
  return (
    <div className={styles.archive}>
      <link
        rel="preload"
        as="image"
        media="(max-width: 560px) and (max-resolution: 2.25dppx)"
        href="/images/compact/splash.webp"
      />
      <p className="eyebrow">Portfolio Archive</p>
      <h1>{data.settings.archiveTitle || "Projects"}</h1>
      <p className={styles.summary}>{data.settings.archiveIntro}</p>
      <Archive base={data.base} items={data.projects.map(card)} />
    </div>
  );
}
export function Study({ data, p }: { data: Site; p: Site["projects"][number] }) {
  const { projects, base } = data;
  const sample = !!base;
  const related = projects
    .filter((other) => other.slug !== p.slug)
    .sort((a, b) => Number(b.category === p.category) - Number(a.category === p.category))
    .slice(0, 2);
  return (
    <article className={styles.study}>
      {!sample && (
        <StructuredData
          type="CreativeWork"
          path={"/projects/" + p.slug}
          title={p.studyTitle ?? p.name}
          description={p.summary}
        />
      )}
      <Link href={base + "/projects"} className="glassButton">
        ← Back to Projects
      </Link>
      <header>
        <p className="eyebrow">
          {p.category} · {sample ? "Private preview" : "Case study"}
        </p>
        <h1>{p.studyTitle ?? p.name}</h1>
        <p className={styles.summary}>{p.summary}</p>
      </header>
      <dl className={styles.facts}>
        {p.role && (
          <div>
            <dt>Role</dt>
            <dd>{p.role}</dd>
          </div>
        )}
        {p.period && (
          <div>
            <dt>Timeline</dt>
            <dd>{p.period}</dd>
          </div>
        )}
        <div>
          <dt>Tools & methods</dt>
          <dd>
            <Tags stack={p.stack} />
          </dd>
        </div>
        {p.sourcePage > 0 && (
          <div>
            <dt>Source</dt>
            <dd>Portfolio · page {p.sourcePage}</dd>
          </div>
        )}
      </dl>
      <Gallery gallery={p.gallery} />
      <div className={styles.panel}>
        {[
          ["Overview", p.overview],
          ["Problem Statement", p.problem],
          ["Objectives", p.objectives],
          ["Methodology", p.methodology],
          ["Implementation", p.implementation],
          ["Results & Evaluation", p.results],
          ["Limitations", p.limitations],
          ["Lessons Learned", p.lessons],
        ]
          .filter(([, paragraph]) => paragraph)
          .map(([title, paragraph], i) => (
            <section key={title}>
              <h2>
                <span>0{i + 1}</span>
                {title}
              </h2>
              <p className={styles.copy}>{paragraph}</p>
            </section>
          ))}
        <div className={styles.actions}>
          {([
            ["github", "View Repository"],
            ["documentUrl", "Project Document"],
            ["presentationUrl", "Presentation / PPT"],
            ["demo", "Live Demo"],
          ] as const).map(([key, label]) => p[key] && (
            <a
              key={key}
              className={key === "github" ? "darkButton" : "glassButton"}
              href={p[key]}
              target="_blank"
              rel="noopener noreferrer"
            >
              {label} <span aria-hidden="true">↗</span>
            </a>
          ))}
          <Link className="glassButton" href={base + "/projects"}>
            All Case Studies
          </Link>
        </div>
      </div>
      {related.length > 0 && (
        <aside aria-label="Related projects">
          <h2>Related Projects</h2>
          <ProjectCards base={base} items={related.map(card)} />
        </aside>
      )}
    </article>
  );
}
