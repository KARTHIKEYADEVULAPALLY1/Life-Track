import { useState } from 'react';

import { createExam, deleteExam, updateExam } from '../../api/studentData.js';
import Button from '../../components/Button/Button.jsx';
import FormField from '../../components/FormField/FormField.jsx';
import SelectField from '../../components/FormField/SelectField.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import { focusFirstInvalidField } from '../../utils/forms.js';
import { formatDate } from '../../utils/reminderText.js';
import DeleteConfirm from './DeleteConfirm.jsx';
import styles from './SetupForm.module.css';

// The ids are also the names the server uses for these fields (docs/API.md section 10).
const FIELD_ORDER = ['subjectId', 'date'];

// The add and edit form for an exam date, inside a Modal.
// subjects: [{ subjectId, subjectName }]. exam: the one being edited, or null to add one.
// Reports the result: onSaved(exam, isNew) or onDeleted(exam).
export default function ExamForm({ exam, subjects, onSaved, onDeleted, onCancel }) {
  const isEdit = exam !== null;
  const [values, setValues] = useState({
    subjectId: isEdit ? exam.subjectId : subjects[0].subjectId,
    date: isEdit ? exam.date : '',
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

    if (!values.date) {
      showFieldErrors({ date: 'Choose the exam date' });
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const saved = isEdit ? await updateExam(exam.id, values) : await createExam(values);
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
      await deleteExam(exam.id);
      onDeleted(exam);
    } catch (error) {
      setSaving(false);
      setFormError(error.message);
    }
  }

  if (confirmingDelete) {
    return (
      <DeleteConfirm
        message={`Remove the ${exam.subjectName} exam on ${formatDate(exam.date)}?`}
        buttonLabel="Remove exam"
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
      <FormField
        id="date"
        label="Exam date"
        type="date"
        value={values.date}
        onChange={(event) => setValue('date', event.target.value)}
        error={fieldErrors.date}
      />

      {formError && (
        <Notice variant="danger">
          {formError} What you typed is still here. Press the button to try again.
        </Notice>
      )}

      <div className={styles.actions}>
        <Button type="submit" fullWidth loading={saving}>
          {isEdit ? 'Save exam' : 'Add exam'}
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
            Remove exam
          </Button>
        </div>
      )}
    </form>
  );
}
