import { FieldError } from './FormField.jsx';
import styles from './FormField.module.css';

// A required choice between a few options, as native radio buttons in a fieldset.
// id: the id of the FIRST option, so a failed submit can move focus to the group.
// options: [{ value, label }]. value: the chosen option's value, or null for none yet.
export default function RadioGroupField({ id, legend, options, value, onChange, error }) {
  const errorId = error ? `${id}-error` : undefined;

  return (
    <fieldset className={styles.radioGroup} aria-describedby={errorId}>
      <legend className={styles.radioLegend}>{legend}</legend>
      {options.map((option, index) => {
        const optionId = index === 0 ? id : `${id}-${index}`;
        return (
          <label key={String(option.value)} className={styles.checkRow} htmlFor={optionId}>
            <input
              id={optionId}
              type="radio"
              name={id}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              aria-invalid={error ? 'true' : undefined}
            />
            <span className={styles.checkText}>{option.label}</span>
          </label>
        );
      })}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </fieldset>
  );
}
