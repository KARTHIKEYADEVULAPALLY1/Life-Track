import styles from './EmptyState.module.css';

// Takes the place of a list that has nothing in it: one sentence saying what is
// missing and one button to fix it (DESIGN.md section 6). Left-aligned, no picture.
// message: the sentence. action: the button, passed in by the page.
export default function EmptyState({ message, action }) {
  return (
    <section className={styles.empty}>
      <p>{message}</p>
      {action}
    </section>
  );
}
