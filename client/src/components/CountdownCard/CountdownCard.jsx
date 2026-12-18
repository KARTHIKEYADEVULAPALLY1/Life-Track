import { formatDate } from '../../utils/reminderText.js';
import Badge from '../Badge/Badge.jsx';
import StatusIcon from '../Notice/StatusIcon.jsx';
import styles from './CountdownCard.module.css';

const SOON_DAYS = 3;

// "Today" and "Tomorrow" replace 0 and 1; otherwise a number with the unit "days".
function Countdown({ daysLeft }) {
  if (daysLeft === 0) return <span className={styles.number}>Today</span>;
  if (daysLeft === 1) return <span className={styles.number}>Tomorrow</span>;
  return (
    <>
      <span className={styles.number}>{daysLeft}</span>
      <span className={styles.unit}>days</span>
    </>
  );
}

// A compact card for an exam or a one-time reminder (DESIGN.md section 6): the big number,
// the unit, the title and the date. Three days or fewer adds a "Soon" badge.
export default function CountdownCard({ countdown }) {
  const edge = countdown.kind === 'exam' ? styles.exam : styles.reminder;

  return (
    <article className={`${styles.card} ${edge}`}>
      <div className={styles.count}>
        <Countdown daysLeft={countdown.daysLeft} />
      </div>
      <h3 className={styles.title}>{countdown.title}</h3>
      <p className={styles.date}>{formatDate(countdown.date)}</p>
      {countdown.daysLeft <= SOON_DAYS && (
        <Badge tone="warning" icon={<StatusIcon variant="warning" size={14} />}>
          Soon
        </Badge>
      )}
    </article>
  );
}
