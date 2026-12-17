import { FieldError } from './FormField.jsx';
import styles from './FormField.module.css';

// A native checkbox whose whole row can be tapped.
// description: optional second line. card: draws the row as a bordered check card.
export default function CheckboxField({
  id,
  label,
  description,
  checked,
  onChange,
  error,
  card = false,
}) {
  const errorId = error ? `${id}-error` : undefined;
  const rowClass = card ? `${styles.checkRow} ${styles.checkCard}` : styles.checkRow;

  return (
    <div className={styles.field}>
      <label className={rowClass} htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={errorId}
        />
        <span className={styles.checkText}>
          <span>{label}</span>
          {description && <span className={styles.checkDescription}>{description}</span>}
        </span>
      </label>
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}
