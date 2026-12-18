import Button from '../../components/Button/Button.jsx';
import { categoryTone } from '../../utils/reminderText.js';
import LowStockBadge from './LowStockBadge.jsx';
import styles from './ReminderCard.module.css';
import StatusBadge from './StatusBadge.jsx';

// One occurrence in the "Today" group: time, title, state, and the one-tap buttons.
// A pending or missed occurrence can be marked Done or Skipped; a marked one can be undone.
export default function OccurrenceRow({ occurrence, busy, onMark }) {
  const { title, localTime, status, category, stock } = occurrence;
  const isMarked = status === 'done' || status === 'skipped';
  const what = `${title} at ${localTime}`;

  return (
    <article className={`${styles.card} ${styles[categoryTone(category)]}`}>
      <div className={styles.top}>
        <span className={styles.time}>{localTime}</span>
        <h3 className={styles.title}>{title}</h3>
        <StatusBadge status={status} />
        <LowStockBadge stock={stock} />
      </div>
      <div className={styles.actions}>
        {isMarked ? (
          <Button
            variant="secondary"
            disabled={busy}
            aria-label={`Undo for ${what}`}
            onClick={() => onMark(occurrence, 'pending')}
          >
            Undo
          </Button>
        ) : (
          <>
            <Button
              disabled={busy}
              aria-label={`Mark ${what} as done`}
              onClick={() => onMark(occurrence, 'done')}
            >
              Done
            </Button>
            <Button
              variant="quiet"
              disabled={busy}
              aria-label={`Skip ${what}`}
              onClick={() => onMark(occurrence, 'skipped')}
            >
              Skip
            </Button>
          </>
        )}
      </div>
    </article>
  );
}
