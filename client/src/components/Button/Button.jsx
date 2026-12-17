import styles from './Button.module.css';

// variant: 'primary' | 'secondary' | 'quiet' | 'danger' (DESIGN.md section 6).
// loading: shows a spinner, keeps the label, and blocks a second press.
// fullWidth: for buttons inside forms.
export default function Button({
  variant = 'primary',
  type = 'button',
  loading = false,
  fullWidth = false,
  disabled = false,
  children,
  ...buttonProps
}) {
  const classNames = [styles.button, styles[variant]];
  if (fullWidth) classNames.push(styles.fullWidth);

  return (
    <button
      type={type}
      className={classNames.join(' ')}
      disabled={disabled || loading}
      aria-busy={loading}
      {...buttonProps}
    >
      {loading && (
        <>
          <span className={styles.spinner} aria-hidden="true" />
          <span className={styles.loadingText}>Loading…</span>
        </>
      )}
      {children}
    </button>
  );
}
