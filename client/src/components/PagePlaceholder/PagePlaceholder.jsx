import styles from './PagePlaceholder.module.css';

// Stands in for a page that is not built yet: a title and a "coming soon" line.
// standalone: for pages outside the app shell (Register, Login, Onboarding),
// which have no navigation and so need their own <main> and padding.
export default function PagePlaceholder({ title, standalone = false, children }) {
  const content = (
    <>
      <h1>{title}</h1>
      <p className={styles.note}>This page is coming soon.</p>
      {children}
    </>
  );

  if (standalone) {
    return <main className={styles.standalone}>{content}</main>;
  }

  return <section className={styles.page}>{content}</section>;
}
