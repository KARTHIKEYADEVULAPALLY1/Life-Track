import { useRef, useState } from 'react';

import { markClass } from '../api/attendance.js';
import { getToday } from '../api/dashboard.js';
import { logHabit } from '../api/habits.js';
import { setReminderEvent } from '../api/reminders.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatNumber } from '../utils/format.js';

// The one-tap actions of the Today page: habit +1, reminder Done/Skip, class Attended/Absent/Cancelled.
// Each one changes the screen at once, then calls the existing endpoint. If the save fails the
// change is taken back and a toast offers Retry; if it works, a toast offers Undo.
// view: the dashboard data on screen. setView: replaces it.

// A unique name for one occurrence, used to block a second tap while one is in flight.
function occurrenceKey(reminderId, scheduledAt) {
  return `${reminderId}|${scheduledAt}`;
}

// Removing a mark puts an occurrence back to missed if its time has passed.
function statusAfterUndo(scheduledAt) {
  return new Date(scheduledAt) < new Date() ? 'missed' : 'pending';
}

function withCount(habit, count) {
  const safeCount = Math.max(0, count);
  return { ...habit, count: safeCount, targetMet: safeCount >= habit.dailyTarget };
}

export default function useTodayActions(view, setView) {
  const { showToast } = useToast();
  // The newest data, for code that runs after a tap and must not see an old copy.
  const viewRef = useRef(view);
  viewRef.current = view;
  // Occurrences and classes with a request still on its way.
  const busyRef = useRef(new Set());
  const [busyKeys, setBusyKeys] = useState([]);
  // How many requests of any kind are still waiting.
  const inFlightRef = useRef(0);

  function startRequest() {
    inFlightRef.current += 1;
  }

  // After a request ends, the whole page is read again, so nudges, stock and streaks are the
  // server's. It waits until no other request is still on its way, so it cannot undo a
  // change that has not been saved yet.
  async function finishRequest() {
    inFlightRef.current -= 1;
    if (inFlightRef.current > 0) return;
    try {
      setView(await getToday());
    } catch (error) {
      showToast({ variant: 'error', message: `Couldn't refresh the page. ${error.message}` });
    }
  }

  function setBusy(key, isBusy) {
    if (isBusy) busyRef.current.add(key);
    else busyRef.current.delete(key);
    setBusyKeys([...busyRef.current]);
  }

  function changeHabit(id, change) {
    setView((current) => ({
      ...current,
      habits: current.habits.map((habit) => (habit.id === id ? change(habit) : habit)),
    }));
  }

  // announce: show the Undo toast (not for the Undo itself).
  async function addToHabit(id, delta, announce = true) {
    const habit = viewRef.current.habits.find((item) => item.id === id);
    if (!habit) return;
    // Undo of a count that is already 0 has nothing to take away.
    const applied = Math.max(0, habit.count + delta) - habit.count;
    if (applied === 0) return;

    startRequest();
    changeHabit(id, (current) => withCount(current, current.count + applied));

    try {
      await logHabit(id, delta);
      if (announce) {
        showToast({
          message: `Added ${formatNumber(delta)} to ${habit.name}`,
          actionLabel: 'Undo',
          onAction: () => addToHabit(id, -delta, false),
        });
      }
    } catch (error) {
      changeHabit(id, (current) => withCount(current, current.count - applied));
      showToast({
        variant: 'error',
        message: error.message,
        actionLabel: 'Retry',
        onAction: () => addToHabit(id, delta, announce),
      });
    } finally {
      await finishRequest();
    }
  }

  function changeOccurrence(reminderId, scheduledAt, newStatus) {
    setView((current) => ({
      ...current,
      reminders: current.reminders.map((item) =>
        item.reminderId === reminderId && item.scheduledAt === scheduledAt
          ? { ...item, status: newStatus }
          : item,
      ),
    }));
  }

  // newStatus: 'done' | 'skipped' | 'pending' (Undo).
  async function markReminder(reminderId, scheduledAt, newStatus, announce = true) {
    const key = occurrenceKey(reminderId, scheduledAt);
    const occurrence = viewRef.current.reminders.find(
      (item) => item.reminderId === reminderId && item.scheduledAt === scheduledAt,
    );
    // A second tap while the first is still on its way does nothing.
    if (!occurrence || busyRef.current.has(key)) return;

    startRequest();
    setBusy(key, true);
    const before = occurrence.status;
    changeOccurrence(
      reminderId,
      scheduledAt,
      newStatus === 'pending' ? statusAfterUndo(scheduledAt) : newStatus,
    );

    try {
      await setReminderEvent(reminderId, scheduledAt, newStatus);
      if (announce) {
        const words = newStatus === 'done' ? 'marked as done' : 'skipped';
        showToast({
          message: `${occurrence.title} ${words}`,
          actionLabel: 'Undo',
          onAction: () => markReminder(reminderId, scheduledAt, 'pending', false),
        });
      }
    } catch (error) {
      changeOccurrence(reminderId, scheduledAt, before);
      showToast({
        variant: 'error',
        message: error.message,
        actionLabel: 'Retry',
        onAction: () => markReminder(reminderId, scheduledAt, newStatus, announce),
      });
    } finally {
      setBusy(key, false);
      await finishRequest();
    }
  }

  function changeClass(slotId, newStatus) {
    setView((current) => ({
      ...current,
      classes: current.classes.map((item) =>
        item.slotId === slotId ? { ...item, status: newStatus } : item,
      ),
    }));
  }

  // newStatus: 'attended' | 'absent' | 'cancelled' | null (Undo).
  async function markSlot(slotId, newStatus, announce = true) {
    const { date, classes } = viewRef.current;
    const item = classes.find((candidate) => candidate.slotId === slotId);
    // A second tap while the first is still on its way does nothing.
    if (!item || busyRef.current.has(slotId)) return;

    startRequest();
    setBusy(slotId, true);
    const before = item.status;
    changeClass(slotId, newStatus);

    try {
      await markClass(slotId, date, newStatus);
      if (announce) {
        showToast({
          message: `${item.subjectName} marked ${newStatus}`,
          actionLabel: 'Undo',
          onAction: () => markSlot(slotId, null, false),
        });
      }
    } catch (error) {
      changeClass(slotId, before);
      showToast({
        variant: 'error',
        message: error.message,
        actionLabel: 'Retry',
        onAction: () => markSlot(slotId, newStatus, announce),
      });
    } finally {
      setBusy(slotId, false);
      await finishRequest();
    }
  }

  return {
    busyKeys,
    occurrenceKey,
    addToHabit,
    markReminder,
    markSlot,
  };
}
