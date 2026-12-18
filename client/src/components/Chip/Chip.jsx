import styles from './Chip.module.css';

// A toggle button for filters and day pickers (DESIGN.md section 6).
// Selected is shown by a check icon and a strong border as well as colour.
// selected: true or false. Other props (onClick, aria-label, id…) go to the button.
export default function Chip({ selected, children, ...buttonProps }) {
  return (
    <button
      type="button"
      className={selected ? `${styles.chip} ${styles.selected}` : styles.chip}
      aria-pressed={selected}
      {...buttonProps}
    >
      {selected && (
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m5 12 5 5 9-10" />
        </svg>
      )}
      {children}
    </button>
  );
}
