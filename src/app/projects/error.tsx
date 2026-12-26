"use client";
import Link from "next/link";
import styles from "@/components/projects/Projects.module.css";

export default function ProjectError({ retry, reset }: { retry?: () => void; reset?: () => void }) {
  return (
    <div className={styles.archive}>
      <div className={styles.panel}>
        <h1>Projects couldn’t load</h1>
        <p role="alert">Please try again or return to the homepage.</p>
        <button type="button" className="darkButton" onClick={() => (retry ?? reset)?.()}>
          Try again
        </button>
        <Link href="/">Return home</Link>
      </div>
    </div>
  );
}
