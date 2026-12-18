import Badge from '../../components/Badge/Badge.jsx';
import Button from '../../components/Button/Button.jsx';
import { checkIcon, missedIcon, skipIcon } from '../Reminders/ReminderIcons.jsx';
import styles from './ClassRow.module.css';

const STATUS_BADGES = {
  attended: { tone: 'success', icon: checkIcon, label: 'Attended' },
  absent: { tone: 'danger', icon: missedIcon, label: 'Absent' },
  cancelled: { tone: 'neutral', icon: skipIcon, label: 'Cancelled' },
};

// One class in "Today's classes": time, subject, and the one-tap buttons.
// An unmarked class can be marked Attended, Absent or Cancelled; a marked one can be undone.
export default function ClassRow({ item, busy, onMark }) {
  const { subjectName, startTime, endTime, status } = item;
  const what = `${subjectName} at ${startTime}`;
  const badge = status ? STATUS_BADGES[status] : null;

  return (
    <article className={styles.card}>
      <div className={styles.top}>
        <span className={styles.time}>
          {startTime}–{endTime}
        </span>
        <h3 className={styles.title}>{subjectName}</h3>
        {badge && (
          <Badge tone={badge.tone} icon={badge.icon}>
            {badge.label}
          </Badge>
        )}
      </div>
      <div className={styles.actions}>
        {status ? (
          <Button
            variant="secondary"
            disabled={busy}
            aria-label={`Undo for ${what}`}
            onClick={() => onMark(item, null)}
          >
            Undo
          </Button>
        ) : (
          <>
            <Button
              disabled={busy}
              aria-label={`Mark ${what} as attended`}
              onClick={() => onMark(item, 'attended')}
            >
              Attended
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              aria-label={`Mark ${what} as absent`}
              onClick={() => onMark(item, 'absent')}
            >
              Absent
            </Button>
            <Button
              variant="quiet"
              disabled={busy}
              aria-label={`Mark ${what} as cancelled`}
              onClick={() => onMark(item, 'cancelled')}
            >
              Cancelled
            </Button>
          </>
        )}
      </div>
    </article>
  );
}
