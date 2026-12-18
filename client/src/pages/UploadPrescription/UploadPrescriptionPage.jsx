import { useRef, useState } from 'react';

import { extractMedicines, suggestTimes } from '../../api/medical.js';
import LinkButton from '../../components/Button/LinkButton.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import ReviewStep from './ReviewStep.jsx';
import UploadStep, { FILE_DELETED_LINE } from './UploadStep.jsx';
import styles from './UploadPrescription.module.css';

// Upload Prescription (DESIGN.md, PRD F6): Upload -> Reading -> Review -> Done.
// Only adults with the Medicine profile reach this page (see App.jsx).

const STEPS = [
  { id: 'upload', label: 'Upload' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Done' },
];
const UNREADABLE_MESSAGE = "We couldn't read this clearly. Add manually.";

// Which messages belong on the file field: the file itself was the problem.
function isFileProblem(error) {
  if (error.status === 400 || error.status === 413) return true;
  return error.status === 422 && error.message !== UNREADABLE_MESSAGE;
}

function StepIndicator({ step }) {
  // "Reading" belongs to the Upload step.
  const current = step === 'reading' ? 'upload' : step;
  const index = STEPS.findIndex((item) => item.id === current);
  return (
    <p className={styles.steps}>
      Step {index + 1} of {STEPS.length}:{' '}
      {STEPS.map((item, position) => (
        <span key={item.id} className={position === index ? styles.currentStep : styles.otherStep}>
          {item.label}
          {position < STEPS.length - 1 && ' · '}
        </span>
      ))}
    </p>
  );
}

export default function UploadPrescriptionPage() {
  const [step, setStep] = useState('upload');
  const [rows, setRows] = useState([]);
  const [fileError, setFileError] = useState('');
  const [failure, setFailure] = useState('');
  const [fileWasSent, setFileWasSent] = useState(false);
  const [createdCount, setCreatedCount] = useState(0);
  const [reviewMessage, setReviewMessage] = useState('');
  const nextKey = useRef(1);

  function makeKey() {
    const key = `medicine-${nextKey.current}`;
    nextKey.current += 1;
    return key;
  }

  function newRow() {
    return {
      key: makeKey(),
      name: '',
      dose: '',
      frequencyPerDay: 1,
      foodTiming: 'after',
      durationDays: '',
      notes: '',
      times: [],
    };
  }

  function fromDraft(medicine) {
    return {
      key: makeKey(),
      name: medicine.name,
      dose: medicine.dose,
      frequencyPerDay: medicine.frequencyPerDay,
      foodTiming: medicine.foodTiming,
      durationDays: medicine.durationDays === null ? '' : String(medicine.durationDays),
      notes: medicine.notes,
      times: medicine.suggestedTimes,
    };
  }

  async function handleRead(file) {
    setFileError('');
    setFailure('');
    setStep('reading');
    try {
      const draft = await extractMedicines(file);
      setFileWasSent(true);
      setRows(draft.medicines.map(fromDraft));
      setReviewMessage('');
      setStep('review');
    } catch (error) {
      setStep('upload');
      if (isFileProblem(error)) {
        setFileError(error.message);
      } else {
        // Unreadable, service down or too many tries: the user can add medicines by hand.
        setFileWasSent(true);
        setFailure(error.message);
      }
    }
  }

  // Manual entry starts with one empty card, with times from the server for its
  // default frequency. If that call fails, the user is told and types the times instead.
  async function startManual() {
    const row = newRow();
    let message = '';
    try {
      row.times = await suggestTimes(row.frequencyPerDay, row.foodTiming);
    } catch (error) {
      row.times = [''];
      message = `${error.message} Enter the times by hand.`;
    }
    setReviewMessage(message);
    setRows([row]);
    setStep('review');
  }

  function handleConfirmed(count) {
    setCreatedCount(count);
    setStep('done');
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <LinkButton to="/reminders" variant="quiet">
          ← Back
        </LinkButton>
        <h1>Upload prescription</h1>
        <StepIndicator step={step} />
      </div>

      {step === 'upload' && (
        <UploadStep
          fileError={fileError}
          failure={failure}
          onRead={handleRead}
          onManual={startManual}
        />
      )}

      {step === 'reading' && (
        <div className={styles.reading} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          <span className={styles.readingStatic}>Loading…</span>
          <p className={styles.readingText}>Reading your document…</p>
          <p className={styles.hint}>This can take up to 20 seconds.</p>
        </div>
      )}

      {step === 'review' && (
        <ReviewStep
          initialRows={rows}
          newRow={newRow}
          initialError={reviewMessage}
          onConfirmed={handleConfirmed}
        />
      )}

      {step === 'done' && (
        <div className={styles.section}>
          <Notice variant="info">
            {createdCount === 1 ? '1 reminder created.' : `${createdCount} reminders created.`}
          </Notice>
          {fileWasSent && <p>{FILE_DELETED_LINE}</p>}
          <LinkButton to="/reminders" variant="primary">
            Go to Reminders
          </LinkButton>
        </div>
      )}
    </div>
  );
}
