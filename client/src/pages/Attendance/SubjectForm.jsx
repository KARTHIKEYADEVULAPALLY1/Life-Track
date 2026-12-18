import { useState } from 'react';

import { createSubject, deleteSubject, updateSubject } from '../../api/studentData.js';
import Button from '../../components/Button/Button.jsx';
import FormField from '../../components/FormField/FormField.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import DeleteConfirm from './DeleteConfirm.jsx';
import styles from './SetupForm.module.css';

const NAME_MESSAGE = 'Enter a name of 1 to 60 characters';

// The add and rename form for a subject, inside a Modal. It talks to the server itself and
// reports the result: onSaved(subject, isNew) or onDeleted(subject).
// subject: { subjectId, subjectName } being edited, or null to add a new one.
export default function SubjectForm({ subject, onSaved, onDeleted, onCancel }) {
  const isEdit = subject !== null;
  const [name, setName] = useState(isEdit ? subject.subjectName : '');
  const [nameError, setNameError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 60) {
      setNameError(NAME_MESSAGE);
      document.getElementById('subjectName')?.focus();
      return;
    }

    setNameError('');
    setSaving(true);
    try {
      const saved = isEdit
        ? await updateSubject(subject.subjectId, trimmed)
        : await createSubject(trimmed);
      onSaved(saved, !isEdit);
    } catch (error) {
      setSaving(false);
      // A duplicate name (409) and a bad name (400) both belong to the name field.
      if (error.status === 409 || error.fields?.name) {
        setNameError(error.fields?.name || error.message);
        document.getElementById('subjectName')?.focus();
      } else {
        setFormError(error.message);
      }
    }
  }

  async function handleDelete() {
    setFormError('');
    setSaving(true);
    try {
      await deleteSubject(subject.subjectId);
      onDeleted(subject);
    } catch (error) {
      setSaving(false);
      setFormError(error.message);
    }
  }

  if (confirmingDelete) {
    return (
      <DeleteConfirm
        message={`Delete ${subject.subjectName}? Its classes, attendance records and exams are deleted too. This cannot be undone.`}
        buttonLabel="Delete subject"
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
        id="subjectName"
        label="Subject name"
        type="text"
        maxLength={60}
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={nameError}
      />

      {formError && (
        <Notice variant="danger">
          {formError} What you typed is still here. Press the button to try again.
        </Notice>
      )}

      <div className={styles.actions}>
        <Button type="submit" fullWidth loading={saving}>
          {isEdit ? 'Save subject' : 'Add subject'}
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
            Delete subject
          </Button>
        </div>
      )}
    </form>
  );
}
