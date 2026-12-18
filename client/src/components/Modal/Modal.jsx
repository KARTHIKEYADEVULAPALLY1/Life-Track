import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

import styles from './Modal.module.css';

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

// A bottom sheet on phones and a centred dialog from 720 px (DESIGN.md section 6).
// Used for create and edit forms and for confirmations, and never stacked.
// Escape and a tap on the backdrop call onClose. Focus moves inside when it opens,
// stays inside while it is open, and returns to the opener when it closes.
export default function Modal({ title, onClose, children }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  // The newest onClose, so the effect below runs only once.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement;
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    // The page behind does not scroll while the dialog is open.
    document.body.style.overflow = 'hidden';

    // Start on the first form field if there is one, otherwise the first control.
    const firstField = dialog.querySelector('input, select, textarea');
    (firstField || dialog.querySelector(FOCUSABLE) || dialog).focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      // Keep Tab and Shift+Tab inside the dialog.
      const controls = [...dialog.querySelectorAll(FOCUSABLE)];
      if (controls.length === 0) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (opener && opener.focus) opener.focus();
    };
  }, []);

  // Only a press that starts on the backdrop itself closes the dialog, so dragging
  // a text selection out of a field and releasing outside does not.
  function handleBackdropPress(event) {
    if (event.target === event.currentTarget) onClose();
  }

  return createPortal(
    <div className={styles.backdrop} onMouseDown={handleBackdropPress}>
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className={styles.header}>
          <h2 id={titleId}>{title}</h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <div className={styles.body}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}
