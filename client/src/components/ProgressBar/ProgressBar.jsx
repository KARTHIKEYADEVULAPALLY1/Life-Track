import styles from './ProgressBar.module.css';

// A bar with its text. The bar never appears alone (DESIGN.md section 6), so the
// text is part of this component and is what screen readers read.
// value, max: the numbers behind the bar. label: the words, for example "5 of 8 glasses".
// category: which category colour fills the bar.
export default function ProgressBar({ value, max, label, category = 'habits' }) {
  // The fill stops at full even if the count goes beyond the target.
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0;

  return (
    <div className={styles.progress}>
      <p className={styles.label}>{label}</p>
      <div
        className={styles.track}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(value, max)}
      >
        <div className={`${styles.fill} ${styles[category]}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
