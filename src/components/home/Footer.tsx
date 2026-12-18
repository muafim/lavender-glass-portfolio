import Link from "next/link";
import { identity } from "@/content/profile";
import { Icon } from "../Icon";
import styles from "./Home.module.css";

export function Footer({ projectPage = false }: {projectPage?: boolean} = {}) {
  return (
    <footer className={styles.footer}>
      <span>© {new Date().getFullYear()} {identity.name}</span>
      {projectPage ? <Link href="/projects">All Projects</Link> : <div>
        <a href="#organizations">Organizations</a>
        <a href="#certifications">Credentials</a>
      </div>}
      <a href={projectPage ? "#top" : "#home"} className="glassButton">Back to Top <Icon name="up" size={16}/></a>
    </footer>
  );
}
