import styles from "@/components/projects/Projects.module.css";
export default function Loading() {
  return (
    <div className={styles.archive}>
      <p role="status" className={styles.panel}>
        Loading projects…
      </p>
    </div>
  );
}
