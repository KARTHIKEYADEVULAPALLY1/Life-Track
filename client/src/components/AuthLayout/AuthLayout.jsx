import styles from './AuthLayout.module.css';

// The frame for Register, Login and Onboarding: one centred column, no navigation.
// Shows the app name and tagline, then the page title, then the page's own content.
export default function AuthLayout({ title, children }) {
  return (
    <main className={styles.layout}>
      <header className={styles.brand}>
        <p className={styles.appName}>LifeTrack</p>
        <p className={styles.tagline}>Less typing, more tracking.</p>
      </header>
      <h1>{title}</h1>
      {children}
    </main>
  );
}
