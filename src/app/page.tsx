import Link from "next/link";
import { Navigation } from "@/components/Navigation";
import { Hero } from "@/components/Hero";
import { PortfolioSections } from "@/components/home/PortfolioSections";
import { Footer } from "@/components/home/Footer";
import { identity, profile, showProfile } from "@/content/profile";
import { showHomeContent } from "@/content/home";
import { pageMeta, StructuredData } from "@/lib/seo";
import styles from "@/components/projects/Projects.module.css";

const ready = showProfile && showHomeContent;
const title = ready ? profile.name + " | " + profile.role : "Portfolio";
const description = ready ? "Karina Wahyu’s portfolio of data analytics, statistical forecasting, market intelligence and AI product development." : "Browse the project archive.";
export const metadata = pageMeta(title, description, "/", undefined, showHomeContent && profile.status === "published");

export default function Home() {
  if (!ready) return <main className={styles.archive}>
    <h1>Portfolio</h1>
    <p className={styles.summary}>The full profile is awaiting publication.</p>
    <div className={styles.toolbar}><div><Link href="/projects" className="darkButton">Browse projects</Link>
      </div></div>
  </main>;
  return (
    <>
      <link rel="preload" as="image" media="(max-width: 560px) and (max-resolution: 2.25dppx)" href="/images/compact/glass-front.webp" fetchPriority="high" />
      <StructuredData type="ProfilePage" path="/" title={title} description={description} />
      <a className="skip" href="#home">Skip to content</a>
      <Navigation profile={identity}/>
      <main id="home" tabIndex={-1}>
        <Hero />
        <PortfolioSections />
      </main>
      <Footer />
    </>
  );
}
