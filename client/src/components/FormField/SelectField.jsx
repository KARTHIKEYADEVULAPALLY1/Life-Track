import { FieldError } from './FormField.jsx';
import styles from './FormField.module.css';

// One labelled drop-down list, with the same look as FormField.
// options: [{ value, label }]. id: also ties the label and error to the select.
export default function SelectField({ id, label, options, value, onChange, error }) {
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className={error ? `${styles.control} ${styles.invalid}` : styles.control}
        value={value}
        onChange={onChange}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={errorId}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}
