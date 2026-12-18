import { useState } from 'react';

import Button from '../../components/Button/Button.jsx';
import { FieldError } from '../../components/FormField/FormField.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import styles from './UploadPrescription.module.css';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const MAX_BYTES = 5 * 1024 * 1024;
export const FILE_DELETED_LINE = 'Your file has been deleted. LifeTrack did not store it.';

// The same limits as the server, checked first so a wrong file is not sent at all.
// The server checks the real type from the file's bytes again.
function checkFile(file) {
  if (!file) return 'Choose a file first';
  if (!ALLOWED_TYPES.includes(file.type)) return 'Choose a JPG, PNG or PDF file';
  if (file.size > MAX_BYTES) return 'Choose a file of 5 MB or less';
  return '';
}

// Step 1. Both notices are always shown before anything is uploaded (FR6.5, FR6.8).
// fileError: a message for the file field. failure: a message after a failed read,
// which offers manual entry.
export default function UploadStep({ fileError, failure, onRead, onManual }) {
  const [file, setFile] = useState(null);
  const [localError, setLocalError] = useState('');
  const error = localError || fileError;

  function handleSubmit(event) {
    event.preventDefault();
    const problem = checkFile(file);
    if (problem) {
      setLocalError(problem);
      document.getElementById('prescriptionFile')?.focus();
      return;
    }
    onRead(file);
  }

  return (
    <form className={styles.section} onSubmit={handleSubmit} noValidate>
      <Notice variant="info">
        Your document is sent to Google Gemini to be read. LifeTrack does not store it. During the
        demo, use a sample document only.
      </Notice>
      <Notice variant="warning">
        Not medical advice. Please follow your doctor&apos;s instructions.
      </Notice>

      {failure && (
        <Notice variant="danger">
          <p>{failure}</p>
          <p>{FILE_DELETED_LINE}</p>
        </Notice>
      )}

      <div className={styles.field}>
        <label className={styles.label} htmlFor="prescriptionFile">
          Prescription file
        </label>
        <p className={styles.hint} id="prescriptionFile-hint">
          JPG, PNG or PDF, up to 5 MB.
        </p>
        <input
          id="prescriptionFile"
          type="file"
          accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
          className={styles.fileInput}
          aria-describedby={
            error ? 'prescriptionFile-hint prescriptionFile-error' : 'prescriptionFile-hint'
          }
          aria-invalid={error ? 'true' : undefined}
          onChange={(event) => {
            setFile(event.target.files[0] || null);
            setLocalError('');
          }}
        />
        {error && <FieldError id="prescriptionFile-error">{error}</FieldError>}
      </div>

      <div className={styles.actions}>
        <Button type="submit" fullWidth>
          Read document
        </Button>
        <Button variant="quiet" fullWidth onClick={onManual}>
          Add medicines manually
        </Button>
      </div>
    </form>
  );
}
