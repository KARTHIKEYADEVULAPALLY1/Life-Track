import Badge from '../../components/Badge/Badge.jsx';
import ProgressBar from '../../components/ProgressBar/ProgressBar.jsx';
import { warningIcon } from '../Reminders/ReminderIcons.jsx';
import styles from './AttendanceFigures.module.css';

function classes(count) {
  return `${count} ${count === 1 ? 'class' : 'classes'}`;
}

// The figures of one block (overall or one subject): the percentage in large type, the bar
// with the threshold tick, the two plain sentences, and the warning badge below the buffer.
// figures: one block of GET /attendance/stats. threshold: the user's setting.
export default function AttendanceFigures({ figures, threshold }) {
  if (figures.held === 0) {
    return (
      <div className={styles.figures}>
        <p className={styles.percentage}>—</p>
        <p className={styles.sentence}>No classes yet.</p>
      </div>
    );
  }

  const barLabel = `${figures.attended} of ${figures.held} classes attended`;

  return (
    <div className={styles.figures}>
      <div className={styles.headline}>
        <p className={styles.percentage}>{figures.percentage}%</p>
        {figures.belowBuffer && (
          <Badge tone="warning" icon={warningIcon}>
            Below {threshold + 3}%
          </Badge>
        )}
      </div>
      <ProgressBar
        value={figures.percentage}
        max={100}
        label={barLabel}
        category="classes"
        tick={threshold}
        tickLabel={`Threshold ${threshold}%`}
      />
      <p className={styles.sentence}>You can skip {classes(figures.canSkip)} more.</p>
      <p className={styles.sentence}>
        {figures.mustAttend === null
          ? `${threshold}% cannot be reached after the classes missed so far.`
          : figures.mustAttend === 0
            ? `You are at or above ${threshold}%.`
            : `Attend ${classes(figures.mustAttend)} more to reach ${threshold}%.`}
      </p>
    </div>
  );
}
