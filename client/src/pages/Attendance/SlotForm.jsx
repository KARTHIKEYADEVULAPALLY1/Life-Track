import { useState } from 'react';

import { createSlot, deleteSlot, updateSlot } from '../../api/studentData.js';
import Button from '../../components/Button/Button.jsx';
import FormField from '../../components/FormField/FormField.jsx';
import SelectField from '../../components/FormField/SelectField.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import { focusFirstInvalidField } from '../../utils/forms.js';
import { WEEK_DAYS } from '../../utils/reminderText.js';
import DeleteConfirm from './DeleteConfirm.jsx';
import styles from './SetupForm.module.css';

// The ids are also the names the server uses for these fields (docs/API.md section 7).
const FIELD_ORDER = ['subjectId', 'dayOfWeek', 'startTime', 'endTime'];

const DAY_OPTIONS = WEEK_DAYS.map((day) => ({ value: String(day.value), label: day.name }));

// The same rules as the server, checked first in the browser. The server checks again.
// "HH:mm" strings compare correctly as text.
function findErrors({ subjectId, startTime, endTime }) {
  const errors = {};
  if (!subjectId) errors.subjectId = 'Choose a subject';
  if (!startTime) errors.startTime = 'Enter a time such as 09:00';
  if (!endTime) errors.endTime = 'Enter a time such as 10:00';
  else if (startTime && endTime <= startTime)
    errors.endTime = 'The end must be later than the start';
  return errors;
}

// The add and edit form for one class in the weekly timetable, inside a Modal.
// subjects: [{ subjectId, subjectName }]. slot: the class being edited, or null to add one.
// Reports the result: onSaved(slot, isNew) or onDeleted(slot).
export default function SlotForm({ slot, subjects, onSaved, onDeleted, onCancel }) {
  const isEdit = slot !== null;
  const [values, setValues] = useState({
    subjectId: isEdit ? slot.subjectId : subjects[0].subjectId,
    dayOfWeek: isEdit ? String(slot.dayOfWeek) : '1',
    startTime: isEdit ? slot.startTime : '09:00',
    endTime: isEdit ? slot.endTime : '10:00',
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
    const body = { ...values, dayOfWeek: Number(values.dayOfWeek) };
    try {
      const saved = isEdit ? await updateSlot(slot.id, body) : await createSlot(body);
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
      await deleteSlot(slot.id);
      onDeleted(slot);
    } catch (error) {
      setSaving(false);
      setFormError(error.message);
    }
  }

  if (confirmingDelete) {
    return (
      <DeleteConfirm
        message={`Remove ${slot.subjectName} on ${DAY_OPTIONS.find((day) => day.value === String(slot.dayOfWeek)).label} at ${slot.startTime}? Attendance already marked for it stays and still counts.`}
        buttonLabel="Remove class"
        busy={saving}
        error={formError}
        onConfirm={handleDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <SelectField
        id="subjectId"
        label="Subject"
        options={subjects.map((item) => ({ value: item.subjectId, label: item.subjectName }))}
        value={values.subjectId}
        onChange={(event) => setValue('subjectId', event.target.value)}
        error={fieldErrors.subjectId}
      />
      <SelectField
        id="dayOfWeek"
        label="Day"
        options={DAY_OPTIONS}
        value={values.dayOfWeek}
        onChange={(event) => setValue('dayOfWeek', event.target.value)}
        error={fieldErrors.dayOfWeek}
      />
      <FormField
        id="startTime"
        label="Starts"
        type="time"
        value={values.startTime}
        onChange={(event) => setValue('startTime', event.target.value)}
        error={fieldErrors.startTime}
      />
      <FormField
        id="endTime"
        label="Ends"
        type="time"
        value={values.endTime}
        onChange={(event) => setValue('endTime', event.target.value)}
        error={fieldErrors.endTime}
      />

      {formError && (
        <Notice variant="danger">
          {formError} What you typed is still here. Press the button to try again.
        </Notice>
      )}

      <div className={styles.actions}>
        <Button type="submit" fullWidth loading={saving}>
          {isEdit ? 'Save class' : 'Add class'}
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
            Remove class
          </Button>
        </div>
      )}
    </form>
  );
}
