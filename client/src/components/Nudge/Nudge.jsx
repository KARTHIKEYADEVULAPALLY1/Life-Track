import StatusIcon from '../Notice/StatusIcon.jsx';
import styles from './Nudge.module.css';

// One nudge as a row card (DESIGN.md section 6): a status icon, one sentence, and the one
// action that goes straight to the fix, passed in by the page.
// An overdue reminder is the urgent kind, so it gets the danger icon.
export default function Nudge({ nudge, action }) {
  const variant = nudge.type === 'reminderOverdue' ? 'danger' : 'warning';

  return (
    <article className={`${styles.card} ${styles[variant]}`}>
      <span className={styles.icon}>
        <StatusIcon variant={variant} />
      </span>
      <p className={styles.message}>{nudge.message}</p>
      {action}
    </article>
  );
}
