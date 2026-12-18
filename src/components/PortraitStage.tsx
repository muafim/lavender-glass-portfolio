import Image from "next/image";
import { Icon } from "./Icon";
import styles from "./PortraitStage.module.css";

export function PortraitStage() {
  return (
    <figure className={styles.stage}>
      <div className={styles.water} aria-hidden="true" />
      <div className={styles.shadow} aria-hidden="true" />
      <div className={styles.art}>
        <div className={styles.lens} aria-hidden="true" />
        <div className={styles.rear} aria-hidden="true" />
        <div className={styles.cutout}>
          <Image className={styles.subject} src="/images/hero/karina-wahyu.png"
            alt="Karina Wahyu in a pale pink headscarf and charcoal blazer"
            width={420} height={580} unoptimized loading="eager" fetchPriority="high" decoding="async" />
        </div>
        <div className={styles.front} aria-hidden="true" />
      </div>
      <figcaption className={styles.badge}><Icon name="school" size={17} /> Statistics · ITS</figcaption>
    </figure>
  );
}
