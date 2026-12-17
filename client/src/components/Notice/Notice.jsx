import StatusIcon from './StatusIcon.jsx';
import styles from './Notice.module.css';

// An inline message block: icon, text and an optional action such as a Retry button.
// variant: 'info' | 'warning' | 'danger'.
// Danger notices are announced by screen readers as soon as they appear.
export default function Notice({ variant = 'info', action = null, children }) {
  return (
    <div
      className={`${styles.notice} ${styles[variant]}`}
      role={variant === 'danger' ? 'alert' : 'status'}
    >
      <span className={styles.icon}>
        <StatusIcon variant={variant} />
      </span>
      <div className={styles.text}>{children}</div>
      {action}
    </div>
  );
}
