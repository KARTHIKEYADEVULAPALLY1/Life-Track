import StatusIcon from '../Notice/StatusIcon.jsx';
import styles from './FormField.module.css';

// One labelled input. Order top to bottom: label, hint, control, error (DESIGN.md section 6).
// id: also used to tie the label, hint and error to the input for screen readers.
// trailing: optional element shown beside the input, such as a Show/Hide button.
// Any other prop (type, value, onChange, autoComplete…) goes to the <input>.
export default function FormField({ id, label, hint, error, trailing = null, ...inputProps }) {
  const hintId = hint ? `${id}-hint` : null;
  const errorId = error ? `${id}-error` : null;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {hint && (
        <p className={styles.hint} id={hintId}>
          {hint}
        </p>
      )}
      <div className={styles.controlRow}>
        <input
          id={id}
          className={error ? `${styles.control} ${styles.invalid}` : styles.control}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          {...inputProps}
        />
        {trailing}
      </div>
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}

// The error line under a control: danger icon plus a message saying what to do.
export function FieldError({ id, children }) {
  return (
    <p className={styles.error} id={id}>
      <StatusIcon variant="danger" size={16} />
      <span>{children}</span>
    </p>
  );
}
