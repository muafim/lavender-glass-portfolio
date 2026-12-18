import { profile } from "@/content/profile";
import { Icon } from "./Icon";
import { PortraitStage } from "./PortraitStage";
import styles from "./Hero.module.css";

export function Hero() {
  return (
    <section aria-labelledby="identity" className={styles.hero}>
      <div className={styles.copy}>
        <p className="eyebrow">Hello, I’m</p>
        <h1 id="identity">{profile.name}</h1>
        <p className={styles.role}>{profile.role}</p>
        <p className={styles.bio}>{profile.bio}</p>
        <div className={styles.actions}>
          <a href="#projects" className="darkButton">View My Work <Icon name="arrow" /></a>
          <a href="#experience" className="glassButton">My Experience <Icon name="down" /></a>
        </div>
        <div className={styles.socials}>
          {profile.linkedin && <a href={profile.linkedin} className="glassButton"><Icon name="linkedin" size={16}/> LinkedIn</a>}
          {profile.instagram && <a href={profile.instagram} className="glassButton"><Icon name="instagram" size={16}/> Instagram</a>}
          {profile.email && <a href={"mailto:" + profile.email} className="glassButton"><Icon name="email" size={16}/> Email</a>}
        </div>
      </div>
      <PortraitStage />
    </section>
  );
}
