import StatusIcon from '../Notice/StatusIcon.jsx';
import styles from './Toast.module.css';

// One short message with at most one action (Undo or Retry), in the opposite colour
// mode so it stands out without relying on colour (DESIGN.md section 6).
// variant: 'default' or 'error'. An error also shows an icon.
export default function Toast({ message, variant = 'default', actionLabel, onAction, onDismiss }) {
  return (
    <div className={styles.toast}>
      {variant === 'error' && <StatusIcon variant="danger" size={20} />}
      <p className={styles.message}>{message}</p>
      {actionLabel && (
        <button type="button" className={styles.button} onClick={onAction}>
          {actionLabel}
        </button>
      )}
      {variant === 'error' && (
        <button type="button" className={styles.button} onClick={onDismiss}>
          Dismiss
        </button>
      )}
    </div>
  );
}
