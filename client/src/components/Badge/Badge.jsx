import styles from './Badge.module.css';

// A small label: tint background, strong text, an optional icon (DESIGN.md section 6).
// It is not interactive.
// tone: 'habits' | 'medicine' | 'care' | 'bookings' | 'success' | 'warning' | 'danger' | 'neutral'.
// Meaning is carried by the words and the icon, never by colour alone.
export default function Badge({ tone = 'neutral', icon = null, children }) {
  return (
    <span className={`${styles.badge} ${styles[tone]}`}>
      {icon}
      {children}
    </span>
  );
}
