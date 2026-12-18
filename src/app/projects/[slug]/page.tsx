import Link from "next/link";
import { notFound } from "next/navigation";
import { projects, card } from "@/content/projects";
import { identity } from "@/content/profile";
import { pageMeta, StructuredData } from "@/lib/seo";
import { Gallery } from "@/components/projects/Gallery";
import { ProjectCards, Tags } from "@/components/projects/ProjectCards";
import styles from "@/components/projects/Projects.module.css";

type Props = {params: Promise<{slug:string}>};
export const dynamicParams = false;
export function generateStaticParams() {
  return projects.map(({slug}) => ({slug}));
}
async function find({params}:Props) {
  const {slug} = await params;
  const item = projects.find(p => p.slug === slug);
  if (!item) notFound();
  return item;
}
export async function generateMetadata(props: Props) {
  const p = await find(props);
  const live = p.status === "published";
  return pageMeta(`${live ? "" : "Preview · "}${p.studyTitle ?? p.name} | ${identity.name}`, (live ? "" : "Sample case study. ") + p.summary,
    "/projects/" + p.slug, p.gallery[0].src, live);
}

export default async function CaseStudy(props: Props) {
  const p = await find(props);
  const sample = p.status !== "published";
  const related = projects.filter(other => other.slug !== p.slug)
    .sort((a,b) => Number(b.category === p.category) - Number(a.category === p.category)).slice(0, 2);
  return <article className={styles.study}>
    {!sample && <StructuredData type="CreativeWork" path={"/projects/"+p.slug} title={p.studyTitle ?? p.name} description={p.summary}/>}
    <Link href="/projects" className="glassButton">← Back to Projects</Link>
    <header>
      <p className="eyebrow">{p.category} · {sample ? "Sample case study" : "Case study"}</p>
      <h1>{p.studyTitle ?? p.name}</h1>
      <p className={styles.summary}>{p.summary}</p>
    </header>
    <dl className={styles.facts}>
      {p.role && <div><dt>Role</dt><dd>{p.role}</dd></div>}
      {p.period && <div><dt>Timeline</dt><dd>{p.period}</dd></div>}
      <div><dt>Tools & methods</dt><dd><Tags stack={p.stack}/></dd></div>
      <div><dt>Source</dt><dd>Portfolio · page {p.sourcePage}</dd></div>
    </dl>
    <Gallery gallery={p.gallery}/>
    <div className={styles.panel}>
      {[
        ["Overview", p.overview], ["Problem Statement", p.problem], ["Objectives", p.objectives],
        ["Methodology", p.methodology], ["Implementation", p.implementation],
        ["Results & Evaluation", p.results], ["Limitations", p.limitations], ["Lessons Learned", p.lessons],
      ].filter(([,paragraph]) => paragraph).map(([title,paragraph], i) => <section key={title}>
        <h2><span>0{i+1}</span>{title}</h2>
        <p className={styles.copy}>{paragraph}</p>
      </section>)}
      <div className={styles.actions}>
        {p.github && <a className="darkButton" href={p.github}>View Repository ↗</a>}
        {p.demo && <a className="glassButton" href={p.demo}>Live Demo ↗</a>}
        <Link className="glassButton" href="/projects">All Case Studies</Link>
      </div>
    </div>
    {related.length > 0 && <aside aria-label="Related projects">
      <h2>Related Projects</h2>
      <ProjectCards items={related.map(card)}/>
    </aside>}
  </article>;
}
