import { useState } from 'react';

import { createHabit, deleteHabit, setHabitCount, updateHabit } from '../../api/habits.js';
import Button from '../../components/Button/Button.jsx';
import FormField from '../../components/FormField/FormField.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import { formatNumber } from '../../utils/format.js';
import { focusFirstInvalidField } from '../../utils/forms.js';
import styles from './HabitForm.module.css';

// The ids are also the names the server uses for these fields (docs/API.md section 4).
const FIELD_ORDER = ['name', 'unit', 'dailyTarget', 'count'];

const TARGET_MESSAGE = 'Enter a number greater than 0, up to 10000';
const COUNT_MESSAGE = 'Enter a number from 0 to 100000';

// A number field gives text. Empty text must not count as 0.
function toNumber(text) {
  return text.trim() === '' ? NaN : Number(text);
}

// The same rules as the server, checked first in the browser. The server checks again.
function findErrors({ name, unit, target, count }, isEdit) {
  const errors = {};
  if (name.trim().length < 1 || name.trim().length > 60) {
    errors.name = 'Enter a name of 1 to 60 characters';
  }
  if (unit.trim().length < 1 || unit.trim().length > 20) {
    errors.unit = 'Enter a unit of 1 to 20 characters, for example glasses';
  }
  const targetNumber = toNumber(target);
  if (!Number.isFinite(targetNumber) || targetNumber <= 0 || targetNumber > 10000) {
    errors.dailyTarget = TARGET_MESSAGE;
  }
  if (isEdit) {
    const countNumber = toNumber(count);
    if (!Number.isFinite(countNumber) || countNumber < 0 || countNumber > 100000) {
      errors.count = COUNT_MESSAGE;
    }
  }
  return errors;
}

// The add and edit form, shown inside a Modal. It talks to the server itself and
// reports the result: onSaved(habit, isNew) or onDeleted(habit).
// habit: the habit being edited, or null to add a new one.
// today: the server's date for today, used when the count is corrected.
export default function HabitForm({ habit, today, onSaved, onDeleted, onCancel }) {
  const isEdit = habit !== null;
  const [name, setName] = useState(isEdit ? habit.name : '');
  const [unit, setUnit] = useState(isEdit ? habit.unit : '');
  const [target, setTarget] = useState(isEdit ? formatNumber(habit.dailyTarget) : '');
  const [count, setCount] = useState(isEdit ? formatNumber(habit.count) : '');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  function showFieldErrors(errors) {
    setFieldErrors(errors);
    focusFirstInvalidField(FIELD_ORDER, errors);
  }

  // Sends only what changed. Returns the habit as it is now.
  async function save() {
    const values = { name: name.trim(), unit: unit.trim(), dailyTarget: Number(target) };
    if (!isEdit) {
      return createHabit(values);
    }

    const changes = {};
    for (const field of Object.keys(values)) {
      if (values[field] !== habit[field]) changes[field] = values[field];
    }

    let saved = habit;
    if (Object.keys(changes).length > 0) {
      saved = await updateHabit(habit.id, changes);
    }
    // The correction goes second, so "met" is judged against the new target.
    if (Number(count) !== saved.count) {
      const log = await setHabitCount(habit.id, today, Number(count));
      saved = { ...saved, count: log.count, targetMet: log.targetMet, streak: log.streak };
    }
    return saved;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const errors = findErrors({ name, unit, target, count }, isEdit);
    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      onSaved(await save(), !isEdit);
    } catch (error) {
      setSaving(false);
      if (error.fields && FIELD_ORDER.some((id) => error.fields[id])) {
        showFieldErrors(error.fields);
      } else {
        // The typed values stay in the form, and the button can simply be pressed again.
        setFormError(error.message);
      }
    }
  }

  async function handleDelete() {
    setFormError('');
    setSaving(true);
    try {
      await deleteHabit(habit.id);
      onDeleted(habit);
    } catch (error) {
      setSaving(false);
      setFormError(error.message);
    }
  }

  if (confirmingDelete) {
    return (
      <div className={styles.form}>
        <p>Delete {habit.name}? Its logs and streak are removed. This cannot be undone.</p>
        {formError && <Notice variant="danger">{formError}</Notice>}
        <div className={styles.actions}>
          <Button variant="danger" fullWidth loading={saving} onClick={handleDelete}>
            Delete habit
          </Button>
          <Button
            variant="quiet"
            fullWidth
            disabled={saving}
            onClick={() => setConfirmingDelete(false)}
          >
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <FormField
        id="name"
        label="Name"
        type="text"
        maxLength={60}
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={fieldErrors.name}
      />
      <FormField
        id="unit"
        label="Unit"
        hint="For example glasses, km or times."
        type="text"
        maxLength={20}
        value={unit}
        onChange={(event) => setUnit(event.target.value)}
        error={fieldErrors.unit}
      />
      <FormField
        id="dailyTarget"
        label="Daily target"
        hint="How much you want to do each day."
        type="number"
        inputMode="decimal"
        min="0"
        step="any"
        value={target}
        onChange={(event) => setTarget(event.target.value)}
        error={fieldErrors.dailyTarget}
      />
      {isEdit && (
        <FormField
          id="count"
          label="Today's count"
          hint="Change this to correct what you logged today."
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={count}
          onChange={(event) => setCount(event.target.value)}
          error={fieldErrors.count}
        />
      )}

      {formError && (
        <Notice variant="danger">
          {formError} What you typed is still here. Press the button to try again.
        </Notice>
      )}

      <div className={styles.actions}>
        <Button type="submit" fullWidth loading={saving}>
          {isEdit ? 'Save habit' : 'Add habit'}
        </Button>
        <Button variant="quiet" fullWidth disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
      </div>

      {isEdit && (
        <div className={styles.dangerZone}>
          <Button
            variant="danger"
            fullWidth
            disabled={saving}
            onClick={() => setConfirmingDelete(true)}
          >
            Delete habit
          </Button>
        </div>
      )}
    </form>
  );
}
