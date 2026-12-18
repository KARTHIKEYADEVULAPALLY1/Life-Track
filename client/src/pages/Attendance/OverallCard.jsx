import AttendanceFigures from './AttendanceFigures.jsx';
import styles from './AttendanceCards.module.css';

// The card at the top of the page: attendance over all subjects.
export default function OverallCard({ overall, threshold }) {
  return (
    <section className={styles.card} aria-labelledby="overall-heading">
      <h2 id="overall-heading" className={styles.name}>
        Overall attendance
      </h2>
      <AttendanceFigures figures={overall} threshold={threshold} />
    </section>
  );
}
