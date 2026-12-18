import { useState } from 'react';

import { createReminder, updateReminder } from '../../api/reminders.js';
import Button from '../../components/Button/Button.jsx';
import Chip from '../../components/Chip/Chip.jsx';
import FormField, { FieldError } from '../../components/FormField/FormField.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import { formatNumber } from '../../utils/format.js';
import { focusFirstInvalidField } from '../../utils/forms.js';
import { CATEGORY_OPTIONS, WEEK_DAYS } from '../../utils/reminderText.js';
import styles from './ReminderForm.module.css';

// The ids are also the names the server uses for these fields (docs/API.md section 5),
// except the medicine ones, which the server calls medicine.dose and so on.
const FIELD_ORDER = [
  'title',
  'category',
  'timesOfDay',
  'daysOfWeek',
  'startDate',
  'endDate',
  'oneTimeAt',
  'notes',
  'dose',
  'tabletsPerIntake',
  'stockCount',
];

const MAX_TIMES = 6;
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

// A number field gives text. Empty text must not count as 0.
function toNumber(text) {
  return text.trim() === '' ? NaN : Number(text);
}

// "2026-12-20T09:00:00.000Z" -> "2026-12-20T14:30" in the browser's zone, for the input.
function toLocalInputValue(isoString) {
  const date = new Date(isoString);
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function todayAsInput() {
  return toLocalInputValue(new Date().toISOString()).slice(0, 10);
}

// The server names medicine fields "medicine.dose"; the form's ids have no prefix.
function toFormErrors(serverFields) {
  const errors = {};
  for (const [name, message] of Object.entries(serverFields)) {
    errors[name.replace('medicine.', '')] = message;
  }
  return errors;
}

// The same rules as the server, checked first in the browser. The server checks again.
function findErrors(values) {
  const errors = {};
  const title = values.title.trim();
  if (title.length < 1 || title.length > 80) errors.title = 'Enter a title of 1 to 80 characters';
  if (values.notes.length > 500) errors.notes = 'Notes can be up to 500 characters';

  if (values.type === 'recurring') {
    if (values.timesOfDay.some((time) => time === '')) {
      errors.timesOfDay = 'Fill in every time, or remove the empty one';
    } else if (new Set(values.timesOfDay).size !== values.timesOfDay.length) {
      errors.timesOfDay = 'Each time must be different';
    }
    if (values.daysOfWeek.length === 0) errors.daysOfWeek = 'Choose at least one day';
    if (values.startDate === '') errors.startDate = 'Choose a start date';
    if (values.endDate !== '' && values.endDate < values.startDate) {
      errors.endDate = 'Choose a date that is not before the start date';
    }
  } else if (values.oneTimeAt === '') {
    errors.oneTimeAt = 'Choose a date and time';
  }

  if (values.category === 'medicine') {
    const tablets = toNumber(values.tabletsPerIntake);
    if (!Number.isFinite(tablets) || tablets < 0.25 || tablets > 20) {
      errors.tabletsPerIntake = 'Enter a number from 0.25 to 20';
    }
    if (values.stockCount.trim() !== '') {
      const stock = toNumber(values.stockCount);
      if (!Number.isFinite(stock) || stock < 0 || stock > 10000) {
        errors.stockCount = 'Enter a number from 0 to 10000';
      }
    }
    if (values.dose.trim().length > 40) errors.dose = 'The dose can be up to 40 characters';
  }
  return errors;
}

function initialValues(reminder) {
  if (reminder === null) {
    return {
      title: '',
      category: 'medicine',
      type: 'recurring',
      timesOfDay: ['08:00'],
      daysOfWeek: ALL_DAYS,
      startDate: todayAsInput(),
      endDate: '',
      oneTimeAt: '',
      notes: '',
      dose: '',
      tabletsPerIntake: '1',
      stockCount: '',
    };
  }
  return {
    title: reminder.title,
    category: reminder.category,
    type: reminder.type,
    timesOfDay: reminder.timesOfDay.length > 0 ? reminder.timesOfDay : ['08:00'],
    daysOfWeek: reminder.daysOfWeek.length > 0 ? reminder.daysOfWeek : ALL_DAYS,
    startDate: reminder.startDate || todayAsInput(),
    endDate: reminder.endDate || '',
    oneTimeAt: reminder.oneTimeAt ? toLocalInputValue(reminder.oneTimeAt) : '',
    notes: reminder.notes,
    dose: reminder.medicine ? reminder.medicine.dose : '',
    tabletsPerIntake: reminder.medicine ? formatNumber(reminder.medicine.tabletsPerIntake) : '1',
    // The stock shown is what is left now, so it only counts as a change if the user edits it.
    stockCount: reminder.stock ? formatNumber(reminder.stock.current) : '',
  };
}

// The add and edit form, shown inside a Modal. It talks to the server itself and
// reports the result: onSaved(reminder, isNew).
// reminder: the reminder being edited, or null to add a new one.
export default function ReminderForm({ reminder, onSaved, onCancel }) {
  const isEdit = reminder !== null;
  const [initial] = useState(() => initialValues(reminder));
  const [values, setValues] = useState(initial);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  function setValue(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function showFieldErrors(errors) {
    setFieldErrors(errors);
    focusFirstInvalidField(FIELD_ORDER, errors);
  }

  function setTime(index, value) {
    setValue(
      'timesOfDay',
      values.timesOfDay.map((time, position) => (position === index ? value : time)),
    );
  }

  function toggleDay(day) {
    const chosen = values.daysOfWeek.includes(day)
      ? values.daysOfWeek.filter((item) => item !== day)
      : [...values.daysOfWeek, day];
    setValue('daysOfWeek', chosen);
  }

  // The body for the server. The type is only sent when adding: it cannot change later.
  function buildBody() {
    const body = {
      title: values.title.trim(),
      category: values.category,
      notes: values.notes.trim(),
    };
    if (values.type === 'recurring') {
      body.timesOfDay = values.timesOfDay;
      body.daysOfWeek = values.daysOfWeek;
      body.startDate = values.startDate;
      // An empty end date clears it when editing; when adding it is simply left out.
      if (values.endDate !== '') body.endDate = values.endDate;
      else if (isEdit) body.endDate = null;
    } else {
      body.oneTimeAt = new Date(values.oneTimeAt).toISOString();
    }
    if (values.category === 'medicine') {
      body.medicine = {
        dose: values.dose.trim(),
        tabletsPerIntake: Number(values.tabletsPerIntake),
      };
      // Sending a stock count starts a new count from now, so it is sent only when typed.
      const stockChanged = values.stockCount.trim() !== initial.stockCount.trim();
      if (values.stockCount.trim() !== '' && stockChanged) {
        body.medicine.stockCount = Number(values.stockCount);
      }
    }
    if (!isEdit) body.type = values.type;
    return body;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const errors = findErrors(values);
    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const body = buildBody();
      const saved = isEdit ? await updateReminder(reminder.id, body) : await createReminder(body);
      onSaved(saved, !isEdit);
    } catch (error) {
      setSaving(false);
      const errors = error.fields ? toFormErrors(error.fields) : {};
      if (FIELD_ORDER.some((id) => errors[id])) {
        showFieldErrors(errors);
      } else {
        // The typed values stay in the form, and the button can simply be pressed again.
        setFormError(error.fields?.medicine || error.message);
      }
    }
  }

  const isRecurring = values.type === 'recurring';

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <FormField
        id="title"
        label="Title"
        type="text"
        maxLength={80}
        value={values.title}
        onChange={(event) => setValue('title', event.target.value)}
        error={fieldErrors.title}
      />

      <div className={styles.field}>
        <label className={styles.label} htmlFor="category">
          Category
        </label>
        <select
          id="category"
          className={styles.control}
          value={values.category}
          onChange={(event) => setValue('category', event.target.value)}
        >
          {CATEGORY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <fieldset className={styles.group} disabled={isEdit}>
        <legend className={styles.label}>How often</legend>
        <div className={styles.cards}>
          {[
            { value: 'recurring', label: 'Recurring', description: 'On chosen days of the week' },
            { value: 'oneTime', label: 'One-time', description: 'Once, at a set date and time' },
          ].map((option) => (
            <label key={option.value} className={styles.card}>
              <input
                type="radio"
                name="type"
                checked={values.type === option.value}
                onChange={() => setValue('type', option.value)}
              />
              <span className={styles.cardText}>
                <span>{option.label}</span>
                <span className={styles.hint}>{option.description}</span>
              </span>
            </label>
          ))}
        </div>
        {isEdit && <p className={styles.hint}>The type cannot be changed after adding.</p>}
      </fieldset>

      {isRecurring ? (
        <>
          <fieldset className={styles.group}>
            <legend className={styles.label}>Times of day</legend>
            {values.timesOfDay.map((time, index) => (
              <div key={index} className={styles.timeRow}>
                <input
                  id={index === 0 ? 'timesOfDay' : undefined}
                  type="time"
                  className={styles.control}
                  aria-label={`Time ${index + 1}`}
                  value={time}
                  onChange={(event) => setTime(index, event.target.value)}
                />
                {values.timesOfDay.length > 1 && (
                  <Button
                    variant="quiet"
                    aria-label={`Remove time ${index + 1}`}
                    onClick={() =>
                      setValue(
                        'timesOfDay',
                        values.timesOfDay.filter((_, position) => position !== index),
                      )
                    }
                  >
                    Remove
                  </Button>
                )}
              </div>
            ))}
            {values.timesOfDay.length < MAX_TIMES && (
              <div>
                <Button
                  variant="secondary"
                  onClick={() => setValue('timesOfDay', [...values.timesOfDay, ''])}
                >
                  Add a time
                </Button>
              </div>
            )}
            {fieldErrors.timesOfDay && <FieldError>{fieldErrors.timesOfDay}</FieldError>}
          </fieldset>

          <fieldset className={styles.group}>
            <legend className={styles.label}>Days</legend>
            <div className={styles.days}>
              {WEEK_DAYS.map((day, index) => (
                <Chip
                  key={day.value}
                  id={index === 0 ? 'daysOfWeek' : undefined}
                  selected={values.daysOfWeek.includes(day.value)}
                  aria-label={day.name}
                  onClick={() => toggleDay(day.value)}
                >
                  {day.letter}
                </Chip>
              ))}
            </div>
            {fieldErrors.daysOfWeek && <FieldError>{fieldErrors.daysOfWeek}</FieldError>}
          </fieldset>

          <FormField
            id="startDate"
            label="Start date"
            type="date"
            value={values.startDate}
            onChange={(event) => setValue('startDate', event.target.value)}
            error={fieldErrors.startDate}
          />
          <FormField
            id="endDate"
            label="End date (optional)"
            hint="Leave empty to repeat with no end."
            type="date"
            value={values.endDate}
            onChange={(event) => setValue('endDate', event.target.value)}
            error={fieldErrors.endDate}
          />
        </>
      ) : (
        <FormField
          id="oneTimeAt"
          label="Date and time"
          type="datetime-local"
          value={values.oneTimeAt}
          onChange={(event) => setValue('oneTimeAt', event.target.value)}
          error={fieldErrors.oneTimeAt}
        />
      )}

      {values.category === 'medicine' && (
        <>
          <FormField
            id="dose"
            label="Dose (optional)"
            hint="For example 500 mg."
            type="text"
            maxLength={40}
            value={values.dose}
            onChange={(event) => setValue('dose', event.target.value)}
            error={fieldErrors.dose}
          />
          <FormField
            id="tabletsPerIntake"
            label="Tablets each time"
            type="number"
            inputMode="decimal"
            min="0.25"
            step="any"
            value={values.tabletsPerIntake}
            onChange={(event) => setValue('tabletsPerIntake', event.target.value)}
            error={fieldErrors.tabletsPerIntake}
          />
          <FormField
            id="stockCount"
            label="Tablets in stock (optional)"
            hint="We count down from this each time you mark a dose as done."
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={values.stockCount}
            onChange={(event) => setValue('stockCount', event.target.value)}
            error={fieldErrors.stockCount}
          />
        </>
      )}

      <div className={styles.field}>
        <label className={styles.label} htmlFor="notes">
          Notes (optional)
        </label>
        <textarea
          id="notes"
          className={styles.textarea}
          rows={3}
          maxLength={500}
          value={values.notes}
          onChange={(event) => setValue('notes', event.target.value)}
          aria-invalid={fieldErrors.notes ? 'true' : undefined}
        />
        {fieldErrors.notes && <FieldError>{fieldErrors.notes}</FieldError>}
      </div>

      {formError && (
        <Notice variant="danger">
          {formError} What you typed is still here. Press the button to try again.
        </Notice>
      )}

      <div className={styles.actions}>
        <Button type="submit" fullWidth loading={saving}>
          {isEdit ? 'Save reminder' : 'Add reminder'}
        </Button>
        <Button variant="quiet" fullWidth disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
