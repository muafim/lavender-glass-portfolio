import Link from "next/link";
import type {Site} from "@/cms/site"
import {lines,pairs} from "@/cms/model"
import { Icon } from "../Icon";
import { SkillShelf } from "./Interactions";
import { Timeline } from "./Timeline";
import { ContactForm } from "./ContactForm";
import { mailConfig } from "@/lib/mail";
import Image from "next/image";
import styles from "./Home.module.css";

function About({about,base}:Site) {
  return (
    <section id="about" tabIndex={-1} aria-labelledby="about-title" className={`${styles.plane} ${styles.about}`}>
      <div>
        <p className="eyebrow">{about.label}</p>
        <h2 id="about-title">{about.title}</h2>
        <div className={styles.quick}>
          {pairs(about.highlights).map(([text,url],i)=><a key={i} href={url?.startsWith("/")?base+url:url}><Icon name={i===0?"layers":i===1?"branch":"school"}/>{text}</a>)}
        </div>
      </div>
      <div className={styles.bio}>
        {lines(about.bio).map((p,i)=><p key={i}>{p}</p>)}
        {[about.location,about.school,about.languages].filter(Boolean).map(p=><p key={p}>{p}</p>)}
        {about.cta&&<a className="glassButton" href={about.ctaUrl.startsWith("/")?base+about.ctaUrl:about.ctaUrl}>{about.cta}<Icon name="down" size={16}/></a>}
        {about.cv&&<a href={about.cv} className="glassButton" download>Download CV</a>}
      </div>
    </section>
  );
}

function Expertise({list}:Site) {
  return (
    <section id="expertise" tabIndex={-1} aria-labelledby="focus-title" className={styles.expertise}>
      <p className="eyebrow">Focus Areas</p>
      <h2 id="focus-title">Areas of Expertise</h2>
      <ul className={styles.focus}>
        {list("expertise").map(({id,fields:{title,description,accent,icon}}) => (
          <li key={id} style={{"--tint":accent+"55"} as React.CSSProperties}>
            <span aria-hidden="true" className={styles.sculpture} style={{backgroundPosition:({Chart:"0 0",Atom:"100% 0",Database:"0 100%",Chat:"100% 100%"} as Record<string,string>)[icon]}}/>
            <h3>{title}</h3>
            <p>{description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Approach({workflow}:Site) {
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

function SelectedProjects({projects,base}:Site) {
  const featured = projects.filter(p => p.featured).slice(0,3);
  return <section id="projects" tabIndex={-1} aria-labelledby="projects-title" className={styles.projects}>
    <div className={styles.heading}>
      <div>
        <p className="eyebrow">Selected Projects{featured.some(p => p.status === "preview") && " · Preview"}</p>
        <h2 id="projects-title">Selected Work</h2>
      </div>
      <Link className="glassButton" href={base+"/projects"}>View All Projects <Icon name="arrow" size={16}/></Link>
    </div>
    <div className={styles.trays}>
      {featured.map(item => <a href={base+"/projects/" + item.slug} key={item.slug}>
        <Image src={item.gallery[0].src} alt="" width={1152} height={643} unoptimized/>
        <span><strong>{item.name}</strong><small>{item.category}{item.status === "preview" && " · Sample"}</small></span>
        <Icon name="arrow"/>
      </a>)}
    </div>
  </section>;
}

function Contact({contact:profile}:Site) {
  const enabled = Boolean(mailConfig());
  return (
    <section id="contact" tabIndex={-1} aria-labelledby="contact-title" className={`${styles.plane} ${styles.contact}`}>
      <div>
        <p className="eyebrow">Let’s Connect</p>
        <h2 id="contact-title">{profile.title}</h2>
        <p>{profile.description}</p>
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

export function PortfolioSections({data}:{data:Site}) {
  return (
    <div className={styles.environment}>
      <div className={styles.content}>
        <About {...data}/>
        <Expertise {...data}/>
        <SkillShelf tools={data.tools} skills={data.skills} intro={data.settings.skillsIntro}/>
        <SelectedProjects {...data}/>
        {data.workflow.length>0&&<Approach {...data}/>}
        <div className={styles.journey}><Timeline data={data}/></div>
        {data.contact.visible&&<Contact {...data}/>}
      </div>
    </div>
  );
}
