import { useEffect, useRef, useState } from 'react';

import { listHabits, logHabit } from '../../api/habits.js';
import Button from '../../components/Button/Button.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import Skeleton from '../../components/Skeleton/Skeleton.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatNumber } from '../../utils/format.js';
import HabitCard from './HabitCard.jsx';
import HabitForm from './HabitForm.jsx';
import styles from './HabitsPage.module.css';

// The same habit with a different count for today.
function withCount(habit, count) {
  const safeCount = Math.max(0, count);
  return { ...habit, count: safeCount, targetMet: safeCount >= habit.dailyTarget };
}

export default function HabitsPage() {
  const { showToast } = useToast();
  // status: 'loading' | 'error' | 'ready'
  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [habits, setHabits] = useState([]);
  const [today, setToday] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  // null when closed; { habit } when open, where habit is null for "add".
  const [modal, setModal] = useState(null);

  // The newest list, for code that runs after a tap and must not see an old copy.
  const habitsRef = useRef(habits);
  habitsRef.current = habits;
  // How many log requests are still waiting for an answer, per habit.
  const pendingRef = useRef({});

  useEffect(() => {
    // "cancelled" stops an old request from overwriting a newer one.
    let cancelled = false;
    async function load() {
      try {
        const data = await listHabits();
        if (cancelled) return;
        setHabits(data.habits);
        setToday(data.date);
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

  function replaceHabit(id, change) {
    setHabits((list) => list.map((habit) => (habit.id === id ? change(habit) : habit)));
  }

  // The one-tap action. The screen changes at once; the server's numbers replace the
  // guess when they arrive. If the save fails, the change is taken back.
  // announce: show the Undo toast (not for the Undo itself).
  async function changeCount(id, delta, announce = true) {
    const habit = habitsRef.current.find((item) => item.id === id);
    if (!habit) return;
    // Undo of a count that is already 0 has nothing to take away.
    const applied = Math.max(0, habit.count + delta) - habit.count;
    if (applied === 0) return;

    pendingRef.current[id] = (pendingRef.current[id] || 0) + 1;
    replaceHabit(id, (current) => withCount(current, current.count + applied));

    try {
      const result = await logHabit(id, delta);
      pendingRef.current[id] -= 1;
      // With more taps still on their way, their answers will be newer than this one.
      if (pendingRef.current[id] === 0) {
        replaceHabit(id, (current) => ({
          ...current,
          count: result.count,
          targetMet: result.targetMet,
          streak: result.streak,
        }));
      }
      if (announce) {
        showToast({
          message: `Added ${formatNumber(delta)} to ${habit.name}`,
          actionLabel: 'Undo',
          onAction: () => changeCount(id, -delta, false),
        });
      }
    } catch (error) {
      pendingRef.current[id] -= 1;
      replaceHabit(id, (current) => withCount(current, current.count - applied));
      showToast({
        variant: 'error',
        message: error.message,
        actionLabel: 'Retry',
        onAction: () => changeCount(id, delta, announce),
      });
    }
  }

  function handleSaved(saved, isNew) {
    setHabits((list) =>
      isNew ? [...list, saved] : list.map((habit) => (habit.id === saved.id ? saved : habit)),
    );
    setModal(null);
    showToast({ message: isNew ? 'Habit added' : 'Habit saved' });
  }

  function handleDeleted(deleted) {
    setHabits((list) => list.filter((habit) => habit.id !== deleted.id));
    setModal(null);
    showToast({ message: `${deleted.name} deleted` });
  }

  const addButton = <Button onClick={() => setModal({ habit: null })}>Add habit</Button>;

  function renderContent() {
    if (status === 'loading') {
      return <Skeleton label="Loading your habits" />;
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
          <p>Couldn&apos;t load your habits.</p>
          <p>{loadError}</p>
        </Notice>
      );
    }

    if (habits.length === 0) {
      return (
        <EmptyState
          message="You have no habits yet. Add one to start tracking."
          action={<Button onClick={() => setModal({ habit: null })}>Add your first habit</Button>}
        />
      );
    }

    return (
      <ul className={styles.list}>
        {habits.map((habit) => (
          <li key={habit.id}>
            <HabitCard
              habit={habit}
              onAdd={changeCount}
              onEdit={(selected) => setModal({ habit: selected })}
            />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h1>Habits</h1>
        {status === 'ready' && habits.length > 0 && addButton}
      </header>

      {renderContent()}

      {modal && (
        <Modal title={modal.habit ? 'Edit habit' : 'Add habit'} onClose={() => setModal(null)}>
          <HabitForm
            habit={modal.habit}
            today={today}
            onSaved={handleSaved}
            onDeleted={handleDeleted}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}
    </section>
  );
}
