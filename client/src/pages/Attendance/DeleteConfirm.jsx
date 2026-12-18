import Button from '../../components/Button/Button.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import styles from './SetupForm.module.css';

// The "are you sure" step of every delete here: it names the thing and says what goes with it.
export default function DeleteConfirm({ message, buttonLabel, busy, error, onConfirm, onCancel }) {
  return (
    <div className={styles.form}>
      <p>{message}</p>
      {error && <Notice variant="danger">{error}</Notice>}
      <div className={styles.actions}>
        <Button variant="danger" fullWidth loading={busy} onClick={onConfirm}>
          {buttonLabel}
        </Button>
        <Button variant="quiet" fullWidth disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
