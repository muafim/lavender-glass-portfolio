import type {Site} from "@/cms/site"
import {pairs} from "@/cms/model"
import { Icon } from "./Icon";
import { PortraitStage } from "./PortraitStage";
import styles from "./Hero.module.css";

export function Hero({data}:{data:Site}) {
  const {profile,social,base}=data
  const href=(v:string)=>v.startsWith("/")?base+v:v
  return (
    <section aria-labelledby="identity" className={styles.hero}>
      <div className={styles.copy}>
        <p className="eyebrow">{profile.greeting}</p>
        <h1 id="identity">{profile.title}</h1>
        <p className={styles.role}>{profile.role}</p>
        <p className={styles.bio}>{profile.bio}</p>
        {profile.description&&<p className={styles.bio}>{profile.description}</p>}
        <div className={styles.actions}>
          {profile.primary && <a href={href(profile.primaryUrl)} className="darkButton">{profile.primary} <Icon name="arrow" /></a>}
          {profile.secondary && <a href={href(profile.secondaryUrl)} className="glassButton">{profile.secondary} <Icon name="down" /></a>}
        </div>
        <div className={styles.socials}>
          {social.linkedin && <a href={social.linkedin} className="glassButton"><Icon name="linkedin" size={16}/> LinkedIn</a>}
          {social.instagram && <a href={social.instagram} className="glassButton"><Icon name="instagram" size={16}/> Instagram</a>}
          {social.github&&<a href={social.github} className="glassButton">GitHub</a>}
          {pairs(social.links).map(([name,url])=><a key={url} className="glassButton" href={url}>{name}</a>)}
          {social.email && <a href={"mailto:" + social.email} className="glassButton"><Icon name="email" size={16}/> Email</a>}
        </div>
      </div>
      <PortraitStage profile={profile}/>
    </section>
  );
}
