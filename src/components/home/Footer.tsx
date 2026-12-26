import Link from "next/link";
import type {Site} from "@/cms/site"
import { Icon } from "../Icon";
import styles from "./Home.module.css";

export function Footer({ data, projectPage = false }: {data:Site;projectPage?: boolean}) {
  return (
    <footer className={styles.footer}>
      <span>{data.settings.copyright.replaceAll("{year}",String(new Date().getFullYear()))} {data.settings.footer}</span>
      {projectPage ? <Link href={data.base+"/projects"}>All Projects</Link> : <div>
        <a href="#organizations">Organizations</a>
        <a href="#certifications">Credentials</a>
      </div>}
      <a href={projectPage ? "#top" : "#home"} className="glassButton">Back to Top <Icon name="up" size={16}/></a>
    </footer>
  );
}
