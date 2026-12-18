import { useState } from 'react';

import { confirmMedicines, suggestTimes } from '../../api/medical.js';
import Button from '../../components/Button/Button.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import { focusFirstInvalidField } from '../../utils/forms.js';
import MedicineCard, { cardFieldIds } from './MedicineCard.jsx';
import styles from './UploadPrescription.module.css';

const MAX_MEDICINES = 20;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

// The same rules as the server's confirm endpoint (docs/API.md section 12).
// The server checks every row again.
function findRowErrors(row) {
  const errors = {};
  const name = row.name.trim();
  if (name.length < 1 || name.length > 80) errors.name = 'Enter a name of 1 to 80 characters';
  if (row.dose.trim().length > 40) errors.dose = 'The dose can be up to 40 characters';

  const days = Number(row.durationDays);
  if (row.durationDays === '' || !Number.isInteger(days) || days < 1 || days > 365) {
    errors.durationDays = 'Enter a whole number of days from 1 to 365';
  }

  if (row.times.length === 0 || row.times.some((time) => !TIME_PATTERN.test(time))) {
    errors.times = 'Fill in every time, or remove the empty one';
  } else if (new Set(row.times).size !== row.times.length) {
    errors.times = 'Each time must be different';
  }

  if (row.notes.length > 500) errors.notes = 'Notes can be up to 500 characters';
  return errors;
}

// "medicines[1].times" from the server -> { 1: { times: message } }.
function toRowErrors(serverFields) {
  const rowErrors = {};
  for (const [name, message] of Object.entries(serverFields)) {
    const match = name.match(/^medicines\[(\d+)\]\.(\w+)$/);
    if (match) {
      const index = Number(match[1]);
      rowErrors[index] = { ...rowErrors[index], [match[2]]: message };
    }
  }
  return rowErrors;
}

function toConfirmRow(row) {
  return {
    name: row.name.trim(),
    dose: row.dose.trim(),
    times: row.times,
    durationDays: Number(row.durationDays),
    notes: row.notes.trim(),
  };
}

// Step 2. The user checks, edits, removes or adds medicines. Nothing is saved until
// "Confirm and create reminders"; the page says so.
// newRow(): makes an empty row. initialError: a message to show from the start.
// onConfirmed(count) moves on to Done.
export default function ReviewStep({ initialRows, newRow, initialError = '', onConfirmed }) {
  const [rows, setRows] = useState(initialRows);
  const [rowErrors, setRowErrors] = useState({});
  const [formError, setFormError] = useState(initialError);
  const [saving, setSaving] = useState(false);

  function updateRow(key, changes) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...changes } : row)));
  }

  // The conversion lives on the server, so new times are always asked for there.
  async function refreshTimes(key, frequencyPerDay, foodTiming) {
    try {
      const times = await suggestTimes(frequencyPerDay, foodTiming);
      updateRow(key, { times });
    } catch (error) {
      setFormError(`${error.message} The times were not updated; you can change them by hand.`);
    }
  }

  function handleChange(row, field, value) {
    updateRow(row.key, { [field]: value });
    if (field === 'frequencyPerDay' || field === 'foodTiming') {
      const next = { ...row, [field]: value };
      refreshTimes(row.key, next.frequencyPerDay, next.foodTiming);
    }
  }

  function addMedicine() {
    const row = newRow();
    setRows((current) => [...current, row]);
    refreshTimes(row.key, row.frequencyPerDay, row.foodTiming);
  }

  function removeMedicine(key) {
    setRows((current) => current.filter((row) => row.key !== key));
    setRowErrors({});
  }

  function showRowErrors(errors) {
    setRowErrors(errors);
    const ids = rows.flatMap((row) => cardFieldIds(row));
    const byId = {};
    rows.forEach((row, index) => {
      for (const field of Object.keys(errors[index] || {})) byId[`${row.key}-${field}`] = true;
    });
    focusFirstInvalidField(ids, byId);
  }

  async function handleConfirm(event) {
    event.preventDefault();
    setFormError('');

    const errors = {};
    rows.forEach((row, index) => {
      const found = findRowErrors(row);
      if (Object.keys(found).length > 0) errors[index] = found;
    });
    if (Object.keys(errors).length > 0) {
      showRowErrors(errors);
      return;
    }

    setRowErrors({});
    setSaving(true);
    try {
      const reminders = await confirmMedicines(rows.map(toConfirmRow));
      onConfirmed(reminders.length);
    } catch (error) {
      setSaving(false);
      const fromServer = error.fields ? toRowErrors(error.fields) : {};
      if (Object.keys(fromServer).length > 0) {
        showRowErrors(fromServer);
      } else {
        setFormError(`${error.message} Nothing was saved. Press the button to try again.`);
      }
    }
  }

  return (
    <form className={styles.section} onSubmit={handleConfirm} noValidate>
      <Notice variant="warning">
        Not medical advice. Please follow your doctor&apos;s instructions.
      </Notice>
      <p className={styles.hint}>
        Check every medicine against your document. Nothing is saved until you press “Confirm and
        create reminders”.
      </p>

      {rows.length > 0 ? (
        <ul className={styles.list}>
          {rows.map((row, index) => (
            <MedicineCard
              key={row.key}
              row={row}
              number={index + 1}
              errors={rowErrors[index] || {}}
              onChange={(field, value) => handleChange(row, field, value)}
              onRemove={() => removeMedicine(row.key)}
            />
          ))}
        </ul>
      ) : (
        <p className={styles.hint}>No medicines in the list. Add one to continue.</p>
      )}

      {rows.length < MAX_MEDICINES && (
        <div>
          <Button variant="secondary" onClick={addMedicine}>
            Add medicine
          </Button>
        </div>
      )}

      {formError && <Notice variant="danger">{formError}</Notice>}

      <div className={styles.pinned}>
        <Button type="submit" fullWidth loading={saving} disabled={rows.length === 0}>
          Confirm and create reminders
        </Button>
      </div>
    </form>
  );
}
