import { useEffect, useState } from 'react';

import { deleteReminder, getReminder, icsUrl } from '../../api/reminders.js';
import Badge from '../../components/Badge/Badge.jsx';
import Button from '../../components/Button/Button.jsx';
import LinkButton from '../../components/Button/LinkButton.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import Skeleton from '../../components/Skeleton/Skeleton.jsx';
import {
  CATEGORY_LABELS,
  categoryTone,
  describeSchedule,
  describeStock,
  formatDate,
} from '../../utils/reminderText.js';
import styles from './ReminderDetail.module.css';
import StatusBadge from './StatusBadge.jsx';

// The detail of one reminder, shown inside a Modal: schedule, notes, medicine stock,
// the last 14 days, and the actions Add to calendar, Edit and Delete.
// reminder: the reminder from the list (shown at once while the details load).
export default function ReminderDetail({ reminder, onEdit, onDeleted }) {
  // status: 'loading' | 'error' | 'ready'
  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [detail, setDetail] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    // "cancelled" stops an old request from overwriting a newer one.
    let cancelled = false;
    async function load() {
      try {
        const data = await getReminder(reminder.id);
        if (cancelled) return;
        setDetail(data);
        setStatus('ready');
      } catch (error) {
        if (cancelled) return;
        setLoadError(error.message);
        setStatus('error');
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [reminder.id, reloadKey]);

  function retry() {
    setStatus('loading');
    setReloadKey((key) => key + 1);
  }

  async function handleDelete() {
    setDeleteError('');
    setDeleting(true);
    try {
      await deleteReminder(reminder.id);
      onDeleted(reminder);
    } catch (error) {
      setDeleting(false);
      setDeleteError(error.message);
    }
  }

  if (confirmingDelete) {
    return (
      <div className={styles.detail}>
        <p>Delete {reminder.title}? Its history is removed too. This cannot be undone.</p>
        {deleteError && <Notice variant="danger">{deleteError}</Notice>}
        <div className={styles.actions}>
          <Button variant="danger" fullWidth loading={deleting} onClick={handleDelete}>
            Delete reminder
          </Button>
          <Button
            variant="quiet"
            fullWidth
            disabled={deleting}
            onClick={() => setConfirmingDelete(false)}
          >
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  // Once loaded, show the fresh copy (it has the latest stock).
  const current = detail ? detail.reminder : reminder;

  return (
    <div className={styles.detail}>
      <div className={styles.summary}>
        <Badge tone={categoryTone(current.category)}>{CATEGORY_LABELS[current.category]}</Badge>
        <p>{describeSchedule(current)}</p>
        {current.type === 'recurring' && (
          <p className={styles.muted}>Starts {formatDate(current.startDate)}</p>
        )}
        {current.notes && <p>{current.notes}</p>}
      </div>

      {current.medicine && (
        <section className={styles.section}>
          <h3>Medicine</h3>
          <p>
            {current.medicine.dose ? `${current.medicine.dose}, ` : ''}
            {current.medicine.tabletsPerIntake}{' '}
            {current.medicine.tabletsPerIntake === 1 ? 'tablet' : 'tablets'} each time
          </p>
          {current.stock ? (
            <p>{describeStock(current.stock)}</p>
          ) : (
            <p className={styles.muted}>Stock is not tracked. Edit the reminder to add a count.</p>
          )}
          {current.stock && current.stock.low && (
            <Notice variant="warning">
              {current.stock.current === 0
                ? 'You have run out of this medicine.'
                : 'This medicine is running low. Time to get more.'}
            </Notice>
          )}
        </section>
      )}

      <section className={styles.section}>
        <h3>Last 14 days</h3>
        {status === 'loading' && <Skeleton label="Loading the history" count={2} />}
        {status === 'error' && (
          <Notice
            variant="danger"
            action={
              <Button variant="secondary" onClick={retry}>
                Retry
              </Button>
            }
          >
            <p>Couldn&apos;t load the history.</p>
            <p>{loadError}</p>
          </Notice>
        )}
        {status === 'ready' && detail.recentEvents.length === 0 && (
          <p className={styles.muted}>Nothing has been due yet.</p>
        )}
        {status === 'ready' && detail.recentEvents.length > 0 && (
          <ul className={styles.events}>
            {detail.recentEvents.map((event) => (
              <li key={event.scheduledAt} className={styles.event}>
                <span>
                  {new Date(event.scheduledAt).toLocaleDateString(undefined, {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                  })}{' '}
                  at {event.localTime}
                </span>
                <StatusBadge status={event.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={styles.actions}>
        <LinkButton href={icsUrl(reminder.id)} download>
          Add to calendar (.ics)
        </LinkButton>
        <Button variant="secondary" onClick={() => onEdit(current)}>
          Edit
        </Button>
        <Button variant="danger" onClick={() => setConfirmingDelete(true)}>
          Delete
        </Button>
      </div>
    </div>
  );
}
