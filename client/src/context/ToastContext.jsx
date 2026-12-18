import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import Toast from '../components/Toast/Toast.jsx';
import styles from './ToastContext.module.css';

// One toast at a time, shown above the bottom bar on phones and bottom-left on desktop.
// Any page can call showToast({ message, actionLabel, onAction, variant }).
// A normal toast goes away after 5 seconds. An error stays until it is dismissed
// (DESIGN.md section 6).
const ToastContext = createContext(null);

const TOAST_SECONDS = 5;

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const dismissToast = useCallback(() => {
    clearTimeout(timerRef.current);
    setToast(null);
  }, []);

  const showToast = useCallback(
    (newToast) => {
      clearTimeout(timerRef.current);
      setToast(newToast);
      if (newToast.variant !== 'error') {
        timerRef.current = setTimeout(dismissToast, TOAST_SECONDS * 1000);
      }
    },
    [dismissToast],
  );

  // Stop the timer if the provider ever goes away.
  useEffect(() => () => clearTimeout(timerRef.current), []);

  function handleAction() {
    const action = toast.onAction;
    dismissToast();
    if (action) action();
  }

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);
  const isError = toast && toast.variant === 'error';

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Two regions that always exist, so screen readers announce what appears in them:
          polite for ordinary toasts, assertive for errors. */}
      <div className={styles.area}>
        <div aria-live="polite" role="status">
          {toast && !isError && (
            <Toast
              message={toast.message}
              actionLabel={toast.actionLabel}
              onAction={handleAction}
              onDismiss={dismissToast}
            />
          )}
        </div>
        <div aria-live="assertive" role="alert">
          {isError && (
            <Toast
              variant="error"
              message={toast.message}
              actionLabel={toast.actionLabel}
              onAction={handleAction}
              onDismiss={dismissToast}
            />
          )}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return value;
}
