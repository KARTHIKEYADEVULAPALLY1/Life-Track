import { useEffect, useState } from 'react';

import { simulateSkips } from '../../api/attendance.js';
import Badge from '../../components/Badge/Badge.jsx';
import Button from '../../components/Button/Button.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import { checkIcon, warningIcon } from '../Reminders/ReminderIcons.jsx';
import styles from './WhatIfPlanner.module.css';

const MAX_SKIP = 200;

// The what-if planner, shown inside a Modal: pick a subject and a number of classes, read
// the result as a sentence. It changes nothing and has no save button.
// subjects: [{ subjectId, subjectName }]. initialSubjectId: the subject it opens on.
export default function WhatIfPlanner({ subjects, initialSubjectId }) {
  const [subjectId, setSubjectId] = useState(initialSubjectId);
  const [skip, setSkip] = useState(1);
  // status: 'loading' | 'error' | 'ready'
  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [result, setResult] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    // "cancelled" stops an old answer from overwriting a newer one.
    let cancelled = false;
    async function load() {
      setStatus('loading');
      try {
        const data = await simulateSkips(subjectId, skip);
        if (cancelled) return;
        setResult(data);
        setStatus('ready');
      } catch (error) {
        if (cancelled) return;
        setLoadError(error.message);
        setStatus('error');
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [subjectId, skip, reloadKey]);

  function changeSkip(value) {
    // A cleared or out-of-range number is brought back into 0 to 200.
    const number = Number.isFinite(value) ? Math.trunc(value) : 0;
    setSkip(Math.min(MAX_SKIP, Math.max(0, number)));
  }

  const subjectName = subjects.find((item) => item.subjectId === subjectId).subjectName;

  function renderResult() {
    if (status === 'error') {
      return (
        <Notice
          variant="danger"
          action={
            <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>
              Retry
            </Button>
          }
        >
          <p>Couldn&apos;t work that out.</p>
          <p>{loadError}</p>
        </Notice>
      );
    }
    // Until the answer for this subject arrives, an older subject's answer is not shown.
    if (result === null || result.subjectId !== subjectId) {
      return <p role="status">Working it out…</p>;
    }
    if (result.resultPercentage === null) {
      return <p role="status">There are no classes to count yet.</p>;
    }

    const classWord = skip === 1 ? 'class' : 'classes';
    return (
      <div className={styles.result} role="status" aria-busy={status === 'loading'}>
        <p>
          {result.currentPercentage === null
            ? 'No classes have been held yet. '
            : `Now you are at ${result.currentPercentage}%. `}
          If you skip the next {skip} {classWord} of {subjectName}, you will be at{' '}
          <strong>{result.resultPercentage}%</strong>.
        </p>
        {result.staysAtOrAboveThreshold ? (
          <Badge tone="success" icon={checkIcon}>
            Stays at or above {result.threshold}%
          </Badge>
        ) : (
          <Badge tone="warning" icon={warningIcon}>
            Falls below {result.threshold}%
          </Badge>
        )}
      </div>
    );
  }

  return (
    <div className={styles.planner}>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="planner-subject">
          Subject
        </label>
        <select
          id="planner-subject"
          className={styles.control}
          value={subjectId}
          onChange={(event) => setSubjectId(event.target.value)}
        >
          {subjects.map((item) => (
            <option key={item.subjectId} value={item.subjectId}>
              {item.subjectName}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="planner-skip">
          Classes to skip
        </label>
        <div className={styles.stepper}>
          <Button
            variant="secondary"
            aria-label="Skip one fewer"
            disabled={skip === 0}
            onClick={() => changeSkip(skip - 1)}
          >
            −
          </Button>
          <input
            id="planner-skip"
            className={`${styles.control} ${styles.number}`}
            type="number"
            inputMode="numeric"
            min="0"
            max={MAX_SKIP}
            step="1"
            value={skip}
            onChange={(event) => changeSkip(event.target.valueAsNumber)}
          />
          <Button
            variant="secondary"
            aria-label="Skip one more"
            disabled={skip === MAX_SKIP}
            onClick={() => changeSkip(skip + 1)}
          >
            +
          </Button>
        </div>
      </div>

      {renderResult()}
    </div>
  );
}
