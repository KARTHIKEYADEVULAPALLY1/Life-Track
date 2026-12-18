import Badge from '../../components/Badge/Badge.jsx';
import Button from '../../components/Button/Button.jsx';
import ProgressBar from '../../components/ProgressBar/ProgressBar.jsx';
import { formatNumber } from '../../utils/format.js';
import styles from './HabitCard.module.css';

function icon(children) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

// A circle with a tick: target met.
const checkIcon = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12 3 3 5-6" />
  </>,
);

// Two arrows chasing each other: repeated every day.
const repeatIcon = icon(
  <>
    <path d="M4 12a8 8 0 0 1 13.5-5.8L20 8.5" />
    <path d="M20 4v4.5h-4.5" />
    <path d="M20 12a8 8 0 0 1-13.5 5.8L4 15.5" />
    <path d="M4 20v-4.5h4.5" />
  </>,
);

// One habit as a row card (DESIGN.md section 6): the habits colour edge, name,
// streak badge, progress bar with its words, the +1 button, and a quiet Edit.
// Without onEdit (on Today) there is no Edit button.
export default function HabitCard({ habit, onAdd, onEdit }) {
  const progressText = `${formatNumber(habit.count)} of ${formatNumber(habit.dailyTarget)} ${habit.unit}`;

  return (
    <article className={styles.card}>
      <div className={styles.top}>
        <h2 className={styles.name}>{habit.name}</h2>
        {habit.targetMet && (
          <Badge tone="success" icon={checkIcon}>
            Done
          </Badge>
        )}
        {habit.streak > 0 ? (
          <Badge tone="habits" icon={repeatIcon}>
            {habit.streak}-day streak
          </Badge>
        ) : (
          <Badge tone="neutral">No streak yet</Badge>
        )}
      </div>

      <ProgressBar value={habit.count} max={habit.dailyTarget} label={progressText} />

      <div className={styles.actions}>
        <Button aria-label={`Add 1 to ${habit.name}`} onClick={() => onAdd(habit.id, 1)}>
          +1
        </Button>
        {onEdit && (
          <Button variant="quiet" aria-label={`Edit ${habit.name}`} onClick={() => onEdit(habit)}>
            Edit
          </Button>
        )}
      </div>
    </article>
  );
}
