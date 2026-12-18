import Badge from '../../components/Badge/Badge.jsx';
import { CATEGORY_LABELS, categoryTone, describeSchedule } from '../../utils/reminderText.js';
import LowStockBadge from './LowStockBadge.jsx';
import styles from './ReminderCard.module.css';

// One reminder in the "All reminders" group. The whole card opens its detail.
export default function ReminderRow({ reminder, onOpen }) {
  const tone = categoryTone(reminder.category);

  return (
    <button
      type="button"
      className={`${styles.card} ${styles[tone]}`}
      onClick={() => onOpen(reminder)}
      aria-label={`Open ${reminder.title}`}
    >
      <span className={styles.top}>
        <span className={styles.title}>{reminder.title}</span>
        <Badge tone={tone}>{CATEGORY_LABELS[reminder.category]}</Badge>
        <LowStockBadge stock={reminder.stock} />
      </span>
      <span className={styles.schedule}>{describeSchedule(reminder)}</span>
    </button>
  );
}
