import Button from '../../components/Button/Button.jsx';
import FormField, { FieldError } from '../../components/FormField/FormField.jsx';
import SelectField from '../../components/FormField/SelectField.jsx';
import styles from './UploadPrescription.module.css';

const MAX_TIMES = 6;

const FREQUENCY_OPTIONS = [
  { value: '1', label: 'Once a day' },
  { value: '2', label: 'Twice a day' },
  { value: '3', label: '3 times a day' },
  { value: '4', label: '4 times a day' },
];

const FOOD_TIMING_OPTIONS = [
  { value: 'before', label: 'Before food' },
  { value: 'after', label: 'After food' },
  { value: 'bedtime', label: 'At bedtime' },
  { value: 'none', label: 'No food timing' },
];

// The ids of one card's inputs, in screen order, so the page can focus the first error.
export function cardFieldIds(row) {
  return ['name', 'dose', 'durationDays', 'times', 'notes'].map((field) => `${row.key}-${field}`);
}

// One editable medicine on the review screen. Everything shown came from the document
// or the user, and is only text: React never renders it as HTML.
// onChange(field, value) updates one field; changing frequency or food timing makes the
// page ask the server for fresh times.
export default function MedicineCard({ row, number, errors, onChange, onRemove }) {
  const id = (field) => `${row.key}-${field}`;

  function setTime(index, value) {
    onChange(
      'times',
      row.times.map((time, position) => (position === index ? value : time)),
    );
  }

  return (
    <li className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={styles.cardTitle}>Medicine {number}</h2>
        <Button variant="quiet" onClick={onRemove} aria-label={`Remove medicine ${number}`}>
          Remove
        </Button>
      </div>

      <FormField
        id={id('name')}
        label="Name"
        type="text"
        maxLength={80}
        value={row.name}
        onChange={(event) => onChange('name', event.target.value)}
        error={errors.name}
      />
      <FormField
        id={id('dose')}
        label="Dose (optional)"
        hint="For example 500 mg."
        type="text"
        maxLength={40}
        value={row.dose}
        onChange={(event) => onChange('dose', event.target.value)}
        error={errors.dose}
      />
      <SelectField
        id={id('frequencyPerDay')}
        label="Times per day"
        options={FREQUENCY_OPTIONS}
        value={String(row.frequencyPerDay)}
        onChange={(event) => onChange('frequencyPerDay', Number(event.target.value))}
      />
      <SelectField
        id={id('foodTiming')}
        label="Before or after food"
        options={FOOD_TIMING_OPTIONS}
        value={row.foodTiming}
        onChange={(event) => onChange('foodTiming', event.target.value)}
      />
      <FormField
        id={id('durationDays')}
        label="Duration in days"
        type="number"
        inputMode="numeric"
        min="1"
        max="365"
        value={row.durationDays}
        onChange={(event) => onChange('durationDays', event.target.value)}
        error={errors.durationDays}
      />

      <fieldset className={styles.group}>
        <legend className={styles.label}>Clock times</legend>
        <p className={styles.hint}>Worked out from your meal times. Change any of them.</p>
        <div className={styles.times}>
          {row.times.map((time, index) => (
            <div key={index} className={styles.timeChip}>
              <input
                id={index === 0 ? id('times') : undefined}
                type="time"
                className={styles.timeInput}
                aria-label={`Medicine ${number}, time ${index + 1}`}
                value={time}
                onChange={(event) => setTime(index, event.target.value)}
              />
              {row.times.length > 1 && (
                <Button
                  variant="quiet"
                  aria-label={`Remove time ${index + 1} of medicine ${number}`}
                  onClick={() =>
                    onChange(
                      'times',
                      row.times.filter((_, position) => position !== index),
                    )
                  }
                >
                  ×
                </Button>
              )}
            </div>
          ))}
          {row.times.length < MAX_TIMES && (
            <Button variant="secondary" onClick={() => onChange('times', [...row.times, ''])}>
              Add a time
            </Button>
          )}
        </div>
        {errors.times && <FieldError>{errors.times}</FieldError>}
      </fieldset>

      <div className={styles.field}>
        <label className={styles.label} htmlFor={id('notes')}>
          Notes (optional)
        </label>
        <textarea
          id={id('notes')}
          className={styles.textarea}
          rows={2}
          maxLength={500}
          value={row.notes}
          onChange={(event) => onChange('notes', event.target.value)}
          aria-invalid={errors.notes ? 'true' : undefined}
        />
        {errors.notes && <FieldError>{errors.notes}</FieldError>}
      </div>
    </li>
  );
}
