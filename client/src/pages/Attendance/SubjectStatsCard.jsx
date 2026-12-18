import Button from '../../components/Button/Button.jsx';
import AttendanceFigures from './AttendanceFigures.jsx';
import styles from './AttendanceCards.module.css';

// One subject's figures, with the "What if I skip…" button that opens the planner.
export default function SubjectStatsCard({ subject, threshold, onWhatIf }) {
  return (
    <article className={styles.card}>
      <h3 className={styles.name}>{subject.subjectName}</h3>
      <AttendanceFigures figures={subject} threshold={threshold} />
      <div className={styles.actions}>
        <Button
          variant="secondary"
          aria-label={`What if I skip classes of ${subject.subjectName}`}
          onClick={() => onWhatIf(subject.subjectId)}
        >
          What if I skip…
        </Button>
      </div>
    </article>
  );
}
