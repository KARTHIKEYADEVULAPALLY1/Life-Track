import { useState } from 'react';

import { createHoliday, deleteHoliday, updateHoliday } from '../../api/studentData.js';
import Button from '../../components/Button/Button.jsx';
import FormField from '../../components/FormField/FormField.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import { focusFirstInvalidField } from '../../utils/forms.js';
import { formatDate } from '../../utils/reminderText.js';
import DeleteConfirm from './DeleteConfirm.jsx';
import styles from './SetupForm.module.css';

// The ids are also the names the server uses for these fields (docs/API.md section 8).
const FIELD_ORDER = ['startDate', 'endDate', 'label'];

// The same rules as the server, checked first in the browser. The server checks again.
// "YYYY-MM-DD" strings compare correctly as text.
function findErrors({ startDate, endDate, label }) {
  const errors = {};
  if (!startDate) errors.startDate = 'Choose a start date';
  if (endDate && startDate && endDate < startDate) {
    errors.endDate = 'Choose a date that is not before the start date';
  }
  if (label.trim().length > 60) errors.label = 'The label can be up to 60 characters';
  return errors;
}

// The add and edit form for a holiday (one day or a range), inside a Modal.
// holiday: the one being edited, or null to add one.
// Reports the result: onSaved(holiday, isNew) or onDeleted(holiday).
export default function HolidayForm({ holiday, onSaved, onDeleted, onCancel }) {
  const isEdit = holiday !== null;
  const [values, setValues] = useState({
    startDate: isEdit ? holiday.startDate : '',
    // A single day is stored with the end equal to the start; the form shows it as empty.
    endDate: isEdit && holiday.endDate !== holiday.startDate ? holiday.endDate : '',
    label: isEdit ? holiday.label : '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  function setValue(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function showFieldErrors(errors) {
    setFieldErrors(errors);
    focusFirstInvalidField(FIELD_ORDER, errors);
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
    // An empty end date means a single day, so it is sent as the start date.
    const body = {
      startDate: values.startDate,
      endDate: values.endDate || values.startDate,
      label: values.label.trim(),
    };
    try {
      const saved = isEdit ? await updateHoliday(holiday.id, body) : await createHoliday(body);
      onSaved(saved, !isEdit);
    } catch (error) {
      setSaving(false);
      if (error.fields && FIELD_ORDER.some((id) => error.fields[id])) {
        showFieldErrors(error.fields);
      } else {
        setFormError(error.message);
      }
    }
  }

  async function handleDelete() {
    setFormError('');
    setSaving(true);
    try {
      await deleteHoliday(holiday.id);
      onDeleted(holiday);
    } catch (error) {
      setSaving(false);
      setFormError(error.message);
    }
  }

  if (confirmingDelete) {
    return (
      <DeleteConfirm
        message={`Remove the holiday starting ${formatDate(holiday.startDate)}? Classes on those days count again.`}
        buttonLabel="Remove holiday"
        busy={saving}
        error={formError}
        onConfirm={handleDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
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
        hint="Leave empty for a single day."
        type="date"
        value={values.endDate}
        onChange={(event) => setValue('endDate', event.target.value)}
        error={fieldErrors.endDate}
      />
      <FormField
        id="label"
        label="Label (optional)"
        type="text"
        maxLength={60}
        value={values.label}
        onChange={(event) => setValue('label', event.target.value)}
        error={fieldErrors.label}
      />

      {formError && (
        <Notice variant="danger">
          {formError} What you typed is still here. Press the button to try again.
        </Notice>
      )}

      <div className={styles.actions}>
        <Button type="submit" fullWidth loading={saving}>
          {isEdit ? 'Save holiday' : 'Add holiday'}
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
            Remove holiday
          </Button>
        </div>
      )}
    </form>
  );
}
