import { useEffect, useRef, useState } from 'react';

import { listOccurrences, listReminders, setReminderEvent } from '../../api/reminders.js';
import Button from '../../components/Button/Button.jsx';
import LinkButton from '../../components/Button/LinkButton.jsx';
import Chip from '../../components/Chip/Chip.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import Skeleton from '../../components/Skeleton/Skeleton.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { FILTERS, matchesFilter } from '../../utils/reminderText.js';
import OccurrenceRow from './OccurrenceRow.jsx';
import ReminderDetail from './ReminderDetail.jsx';
import ReminderForm from './ReminderForm.jsx';
import ReminderRow from './ReminderRow.jsx';
import styles from './RemindersPage.module.css';

// A unique name for one occurrence, used to block a second tap while one is in flight.
function occurrenceKey(reminderId, scheduledAt) {
  return `${reminderId}|${scheduledAt}`;
}

// Removing a mark puts an occurrence back to missed if its time has passed.
function statusAfterUndo(scheduledAt) {
  return new Date(scheduledAt) < new Date() ? 'missed' : 'pending';
}

export default function RemindersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  // status: 'loading' | 'error' | 'ready'
  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [reminders, setReminders] = useState([]);
  const [occurrences, setOccurrences] = useState([]);
  const [filter, setFilter] = useState('all');
  const [reloadKey, setReloadKey] = useState(0);
  // The occurrences with a request still on its way.
  const [busyKeys, setBusyKeys] = useState([]);
  // null when closed; { mode: 'detail' | 'form', reminder } when open (reminder is null for "add").
  const [modal, setModal] = useState(null);

  // The newest list, for code that runs after a tap and must not see an old copy.
  const occurrencesRef = useRef(occurrences);
  occurrencesRef.current = occurrences;
  const busyRef = useRef(new Set());

  // Reads both lists from the server. Used for the first load and after a save or delete.
  async function fetchAll() {
    const [reminderList, today] = await Promise.all([listReminders(), listOccurrences()]);
    setReminders(reminderList);
    setOccurrences(today.occurrences);
  }

  useEffect(() => {
    // "cancelled" stops an old request from overwriting a newer one.
    let cancelled = false;
    async function load() {
      try {
        const [reminderList, today] = await Promise.all([listReminders(), listOccurrences()]);
        if (cancelled) return;
        setReminders(reminderList);
        setOccurrences(today.occurrences);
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
  }, [reloadKey]);

  function reload() {
    setStatus('loading');
    setReloadKey((key) => key + 1);
  }

  async function refreshAfterChange() {
    try {
      await fetchAll();
    } catch (error) {
      showToast({ variant: 'error', message: `Couldn't refresh the list. ${error.message}` });
    }
  }

  function changeOccurrenceStatus(reminderId, scheduledAt, newStatus) {
    setOccurrences((list) =>
      list.map((item) =>
        item.reminderId === reminderId && item.scheduledAt === scheduledAt
          ? { ...item, status: newStatus }
          : item,
      ),
    );
  }

  // The server's new stock figures replace the old ones on the reminder and its occurrences.
  function applyStock(reminderId, stock) {
    setReminders((list) =>
      list.map((item) => (item.id === reminderId ? { ...item, stock } : item)),
    );
    setOccurrences((list) =>
      list.map((item) => (item.reminderId === reminderId ? { ...item, stock } : item)),
    );
  }

  // The one-tap action. The screen changes at once; if the save fails it is taken back.
  // announce: show the Undo toast (not for the Undo itself).
  async function markOccurrence(reminderId, scheduledAt, newStatus, announce = true) {
    const key = occurrenceKey(reminderId, scheduledAt);
    const occurrence = occurrencesRef.current.find(
      (item) => item.reminderId === reminderId && item.scheduledAt === scheduledAt,
    );
    // A second tap while the first is still on its way does nothing.
    if (!occurrence || busyRef.current.has(key)) return;

    busyRef.current.add(key);
    setBusyKeys([...busyRef.current]);
    const before = occurrence.status;
    changeOccurrenceStatus(
      reminderId,
      scheduledAt,
      newStatus === 'pending' ? statusAfterUndo(scheduledAt) : newStatus,
    );

    try {
      const result = await setReminderEvent(reminderId, scheduledAt, newStatus);
      applyStock(reminderId, result.stock);
      if (announce) {
        const words = newStatus === 'done' ? 'marked as done' : 'skipped';
        showToast({
          message: `${occurrence.title} ${words}`,
          actionLabel: 'Undo',
          onAction: () => markOccurrence(reminderId, scheduledAt, 'pending', false),
        });
      }
    } catch (error) {
      changeOccurrenceStatus(reminderId, scheduledAt, before);
      showToast({
        variant: 'error',
        message: error.message,
        actionLabel: 'Retry',
        onAction: () => markOccurrence(reminderId, scheduledAt, newStatus, announce),
      });
    } finally {
      busyRef.current.delete(key);
      setBusyKeys([...busyRef.current]);
    }
  }

  function handleMark(occurrence, newStatus) {
    markOccurrence(occurrence.reminderId, occurrence.scheduledAt, newStatus);
  }

  async function handleSaved(saved, isNew) {
    setModal(null);
    showToast({ message: isNew ? 'Reminder added' : 'Reminder saved' });
    await refreshAfterChange();
  }

  async function handleDeleted(deleted) {
    setModal(null);
    showToast({ message: `${deleted.title} deleted` });
    await refreshAfterChange();
  }

  const canUploadPrescription = user.isAdult && user.profiles.includes('medicine');
  const visibleReminders = reminders.filter((item) => matchesFilter(item.category, filter));
  const visibleOccurrences = occurrences.filter((item) => matchesFilter(item.category, filter));

  function renderBody() {
    if (status === 'loading') {
      return <Skeleton label="Loading your reminders" />;
    }

    if (status === 'error') {
      return (
        <Notice
          variant="danger"
          action={
            <Button variant="secondary" onClick={reload}>
              Retry
            </Button>
          }
        >
          <p>Couldn&apos;t load your reminders.</p>
          <p>{loadError}</p>
        </Notice>
      );
    }

    if (reminders.length === 0) {
      return (
        <EmptyState
          message="You have no reminders yet. Add one for a medicine, a routine or an appointment."
          action={
            <Button onClick={() => setModal({ mode: 'form', reminder: null })}>
              Add your first reminder
            </Button>
          }
        />
      );
    }

    return (
      <>
        <div className={styles.chips} role="group" aria-label="Filter by category">
          {FILTERS.map((item) => (
            <Chip key={item.id} selected={filter === item.id} onClick={() => setFilter(item.id)}>
              {item.label}
            </Chip>
          ))}
        </div>

        <section className={styles.group} aria-labelledby="today-heading">
          <h2 id="today-heading">Today</h2>
          {visibleOccurrences.length === 0 ? (
            <p className={styles.muted}>Nothing is due today.</p>
          ) : (
            <ul className={styles.list}>
              {visibleOccurrences.map((item) => (
                <li key={occurrenceKey(item.reminderId, item.scheduledAt)}>
                  <OccurrenceRow
                    occurrence={item}
                    busy={busyKeys.includes(occurrenceKey(item.reminderId, item.scheduledAt))}
                    onMark={handleMark}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={styles.group} aria-labelledby="all-heading">
          <h2 id="all-heading">All reminders</h2>
          {visibleReminders.length === 0 ? (
            <p className={styles.muted}>No reminders in this category.</p>
          ) : (
            <ul className={styles.list}>
              {visibleReminders.map((item) => (
                <li key={item.id}>
                  <ReminderRow
                    reminder={item}
                    onOpen={(selected) => setModal({ mode: 'detail', reminder: selected })}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </>
    );
  }

  function renderModal() {
    if (!modal) return null;
    const close = () => setModal(null);

    if (modal.mode === 'detail') {
      return (
        <Modal title={modal.reminder.title} onClose={close}>
          <ReminderDetail
            reminder={modal.reminder}
            onEdit={(selected) => setModal({ mode: 'form', reminder: selected })}
            onDeleted={handleDeleted}
          />
        </Modal>
      );
    }
    return (
      <Modal title={modal.reminder ? 'Edit reminder' : 'Add reminder'} onClose={close}>
        <ReminderForm reminder={modal.reminder} onSaved={handleSaved} onCancel={close} />
      </Modal>
    );
  }

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h1>Reminders</h1>
        <div className={styles.headerActions}>
          {status === 'ready' && canUploadPrescription && (
            <LinkButton to="/reminders/upload">Upload prescription</LinkButton>
          )}
          {status === 'ready' && reminders.length > 0 && (
            <Button onClick={() => setModal({ mode: 'form', reminder: null })}>Add reminder</Button>
          )}
        </div>
      </header>

      {renderBody()}
      {renderModal()}
    </section>
  );
}
