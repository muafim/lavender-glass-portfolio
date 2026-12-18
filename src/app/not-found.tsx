import Link from "next/link";
import styles from "@/components/projects/Projects.module.css";
export default function NotFound() {
  return <main className={styles.archive}>
    <p className="eyebrow">404 · Page unavailable</p>
    <h1>Page not found</h1>
    <p className={styles.summary}>The requested page may have moved or may be unpublished.</p>
    <div className={styles.toolbar}><div><Link href="/projects" className="darkButton">Browse projects</Link><Link href="/" className="glassButton">Return home</Link></div></div>
  </main>;
}
