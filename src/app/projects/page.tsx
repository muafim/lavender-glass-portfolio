import { Archive } from "@/components/projects/Archive";
import { projects, card } from "@/content/projects";
import { identity } from "@/content/profile";
import { pageMeta, StructuredData } from "@/lib/seo";
import styles from "@/components/projects/Projects.module.css";

const title = "Selected & Archived Work";
const description = "Explore Karina’s dashboards, forecasting studies, spatial analyses and product prototypes.";
export const metadata = pageMeta(`Projects | ${identity.name}`, description, "/projects", undefined, projects.length > 0);

export default function Projects() {
  return <div className={styles.archive}>
    {projects.length > 0 && <link rel="preload" as="image" media="(max-width: 560px) and (max-resolution: 2.25dppx)" href="/images/compact/splash.webp" />}
    {projects.length > 0 && <StructuredData type="CollectionPage" title={title} path="/projects" description={description}/>}
    <p className="eyebrow">Portfolio Archive</p>
    <h1>{title}</h1>
    <p className={styles.summary}>{description}</p>
    <Archive items={projects.map(card)} />
  </div>;
}
