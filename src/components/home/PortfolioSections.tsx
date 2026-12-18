import Link from "next/link";
import { about, focusAreas, journey, workflow, tools, skills, homeStatus } from "@/content/home";
import { Icon } from "../Icon";
import { SkillShelf } from "./Interactions";
import { Timeline } from "./Timeline";
import { ContactForm } from "./ContactForm";
import { projects } from "@/content/projects";
import { profile } from "@/content/profile";
import { mailConfig } from "@/lib/mail";
import Image from "next/image";
import styles from "./Home.module.css";

function About() {
  return (
    <section id="about" tabIndex={-1} aria-labelledby="about-title" className={`${styles.plane} ${styles.about}`}>
      <div>
        <p className="eyebrow">About Me{homeStatus !== "published" && " · Draft"}</p>
        <h2 id="about-title">{about.title}</h2>
        <div className={styles.quick}>
          <a href="#expertise"><Icon name="layers"/>Focus Areas</a>
          <a href="#approach"><Icon name="branch"/>Workflow</a>
          <a href="#education"><Icon name="school"/>Education</a>
        </div>
      </div>
      <div className={styles.bio}>
        <p>{about.introduction}</p>
        <p>{about.interests}</p>
        <a className="glassButton" href="#experience">Explore My Journey <Icon name="down" size={16}/></a>
      </div>
    </section>
  );
}

function Expertise() {
  return (
    <section id="expertise" tabIndex={-1} aria-labelledby="focus-title" className={styles.expertise}>
      <p className="eyebrow">Focus Areas{homeStatus !== "published" && " · Preview"}</p>
      <h2 id="focus-title">Areas of Expertise</h2>
      <ul className={styles.focus}>
        {focusAreas.map(([title, description]) => (
          <li key={title}>
            <span aria-hidden="true" className={styles.sculpture} />
            <h3>{title}</h3>
            <p>{description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Approach() {
  return (
    <section id="approach" tabIndex={-1} aria-labelledby="process-title" className={`${styles.plane} ${styles.approach}`}>
      <p className="eyebrow">Work Approach</p>
      <h2 id="process-title">Analytical Workflow</h2>
      <ol className={styles.steps}>
        {workflow.map(([step, detail], index) => (
          <li key={step}>
            <span aria-hidden="true">0{index + 1}</span>
            <h3>{step}</h3>
            <p>{detail}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function SelectedProjects() {
  const featured = projects.filter(p => p.featured).slice(0,3);
  return <section id="projects" tabIndex={-1} aria-labelledby="projects-title" className={styles.projects}>
    <div className={styles.heading}>
      <div>
        <p className="eyebrow">Selected Projects{featured.some(p => p.status === "preview") && " · Preview"}</p>
        <h2 id="projects-title">Selected Work</h2>
      </div>
      <Link className="glassButton" href="/projects">View All Projects <Icon name="arrow" size={16}/></Link>
    </div>
    <div className={styles.trays}>
      {featured.map(item => <a href={"/projects/" + item.slug} key={item.slug}>
        <Image src={item.gallery[0].src} alt="" width={1152} height={643} unoptimized/>
        <span><strong>{item.name}</strong><small>{item.category}{item.status === "preview" && " · Sample"}</small></span>
        <Icon name="arrow"/>
      </a>)}
    </div>
  </section>;
}

function Contact() {
  const enabled = Boolean(mailConfig());
  return (
    <section id="contact" tabIndex={-1} aria-labelledby="contact-title" className={`${styles.plane} ${styles.contact}`}>
      <div>
        <p className="eyebrow">Let’s Connect</p>
        <h2 id="contact-title">Have something to discuss?</h2>
        <p>Draft a question about a project, a research idea or a collaboration.</p>
        <p className={styles.notice}>
          {profile.email && <><a href={"mailto:" + profile.email}>{profile.email}</a><br/></>}
          {enabled ? "Your details will be shared with the email service to deliver your message." :
            "Email me directly, or copy a draft below. This form doesn’t send or save messages."}
        </p>
      </div>
      <ContactForm enabled={enabled} />
    </section>
  );
}

export function PortfolioSections() {
  return (
    <div className={styles.environment}>
      <div className={styles.content}>
        <About />
        <Expertise />
        <SkillShelf tools={tools} skills={skills}/>
        <SelectedProjects />
        <Approach />
        <div className={styles.journey}>{journey.map(group => <Timeline key={group.id} group={group}/>)}</div>
        <Contact />
      </div>
    </div>
  );
}
