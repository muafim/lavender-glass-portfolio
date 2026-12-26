import { portrait, original } from "@/cms/model";
import Image from "next/image";
import { Icon } from "./Icon";
import styles from "./PortraitStage.module.css";

export function PortraitStage({ profile: f }: { profile: Record<string, string> }) {
  const studio = f.photo === portrait;
  const style: React.CSSProperties = {
    transform:
      "translate(" +
      (50 - Number(f.x)) * 1.2 +
      "%," +
      (50 - Number(f.y)) * 1.2 +
      "%) scale(" +
      Number(f.zoom) / 100 +
      ")",
  };
  return (
    <figure className={styles.stage}>
      <div className={styles.water} aria-hidden="true" />
      <div className={styles.shadow} aria-hidden="true" />
      <div className={styles.art}>
        <div className={styles.lens} aria-hidden="true" />
        <div className={styles.rear} aria-hidden="true" />
        <div className={styles.cutout}>
          <Image
            className={
              studio
                ? styles.studio
                : f.photo === original || f.photo === "/api/media/seed-1"
                  ? styles.subject
                  : styles.custom
            }
            style={style}
            src={f.photo || original}
            alt={f.alt}
            width={420}
            height={580}
            unoptimized
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
        </div>
        <div className={styles.front} aria-hidden="true" />
      </div>
      {f.badge && (
        <figcaption className={styles.badge}>
          <Icon name="school" size={17} /> {f.badge}
        </figcaption>
      )}
    </figure>
  );
}
