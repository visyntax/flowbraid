import styles from "./wordmark.module.css";

/** The shared visual name; its caller owns the home link or surrounding layout. */
export function Wordmark() {
  return (
    <span className={styles.wordmark}>
      flowbraid
      <span className={styles["wordmark-dot"]} aria-hidden="true">
        .
      </span>
    </span>
  );
}
