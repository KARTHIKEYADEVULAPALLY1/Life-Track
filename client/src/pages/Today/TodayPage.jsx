import { useEffect, useState } from 'react';

import { getToday } from '../../api/dashboard.js';
import Button from '../../components/Button/Button.jsx';
import LinkButton from '../../components/Button/LinkButton.jsx';
import CountdownCard from '../../components/CountdownCard/CountdownCard.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import Nudge from '../../components/Nudge/Nudge.jsx';
import Skeleton from '../../components/Skeleton/Skeleton.jsx';
import useLoad from '../../hooks/useLoad.js';
import useTodayActions from '../../hooks/useTodayActions.js';
import { formatDayHeading } from '../../utils/format.js';
import ClassRow from '../Attendance/ClassRow.jsx';
import HabitCard from '../Habits/HabitCard.jsx';
import OccurrenceRow from '../Reminders/OccurrenceRow.jsx';
import styles from './TodayPage.module.css';

const MAX_NUDGES = 3;

function isEverythingEmpty(view) {
  return (
    view.habits.length === 0 &&
    view.holiday === null &&
    view.classes.length === 0 &&
    view.reminders.length === 0 &&
    view.countdowns.length === 0 &&
    view.nudges.length === 0
  );
}

export default function TodayPage() {
  const load = useLoad(getToday);
  // A copy of the loaded data that the one-tap actions change at once.
  const [view, setView] = useState(null);
  const actions = useTodayActions(view, setView);

  useEffect(() => {
    if (load.status === 'ready') setView(load.data);
  }, [load.status, load.data]);

  // The one action of a nudge: straight to the fix.
  // A reminder can be overdue more than once today; the third nudge for it is for its
  // third missed occurrence, because both lists are in time order.
  function renderNudgeAction(nudge, index) {
    if (nudge.type === 'reminderOverdue') {
      const earlier = view.nudges
        .slice(0, index)
        .filter((item) => item.type === nudge.type && item.targetId === nudge.targetId).length;
      const overdue = view.reminders.filter(
        (item) => item.reminderId === nudge.targetId && item.status === 'missed',
      )[earlier];
      return (
        <Button
          variant="secondary"
          aria-label={`Mark done: ${nudge.message}`}
          disabled={!overdue}
          onClick={() => actions.markReminder(overdue.reminderId, overdue.scheduledAt, 'done')}
        >
          Mark done
        </Button>
      );
    }
    if (nudge.type === 'stockLow') {
      return <LinkButton to="/reminders">Open reminders</LinkButton>;
    }
    if (nudge.type === 'attendanceLow') {
      return <LinkButton to="/attendance">Open attendance</LinkButton>;
    }
    return (
      <Button
        variant="secondary"
        aria-label={`Add 1: ${nudge.message}`}
        onClick={() => actions.addToHabit(nudge.targetId, 1)}
      >
        +1
      </Button>
    );
  }

  function renderNudges() {
    const nudges = view.nudges.slice(0, MAX_NUDGES);
    if (nudges.length === 0) return null;
    return (
      <section className={`${styles.section} ${styles.nudges}`} aria-labelledby="nudges-heading">
        <h2 id="nudges-heading">Needs attention</h2>
        <ul className={styles.list}>
          {nudges.map((nudge, index) => (
            <li key={`${nudge.type}-${nudge.targetId}-${index}`}>
              <Nudge nudge={nudge} action={renderNudgeAction(nudge, index)} />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  function renderHabits() {
    if (view.habits.length === 0) return null;
    return (
      <section className={`${styles.section} ${styles.habits}`} aria-labelledby="habits-heading">
        <h2 id="habits-heading">Habits</h2>
        <ul className={styles.list}>
          {view.habits.map((habit) => (
            <li key={habit.id}>
              <HabitCard habit={habit} onAdd={actions.addToHabit} />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  function renderClasses() {
    if (view.holiday === null && view.classes.length === 0) return null;
    return (
      <section className={`${styles.section} ${styles.classes}`} aria-labelledby="classes-heading">
        <h2 id="classes-heading">Classes</h2>
        {view.holiday ? (
          <Notice variant="info">
            Today is a holiday{view.holiday.label ? `: ${view.holiday.label}` : ''}. No classes are
            counted.
          </Notice>
        ) : (
          <ul className={styles.list}>
            {view.classes.map((item) => (
              <li key={item.slotId}>
                <ClassRow
                  item={item}
                  busy={actions.busyKeys.includes(item.slotId)}
                  onMark={(selected, status) => actions.markSlot(selected.slotId, status)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  function renderReminders() {
    if (view.reminders.length === 0) return null;
    return (
      <section
        className={`${styles.section} ${styles.reminders}`}
        aria-labelledby="reminders-heading"
      >
        <h2 id="reminders-heading">Reminders</h2>
        <ul className={styles.list}>
          {view.reminders.map((occurrence) => (
            <li key={actions.occurrenceKey(occurrence.reminderId, occurrence.scheduledAt)}>
              <OccurrenceRow
                occurrence={occurrence}
                busy={actions.busyKeys.includes(
                  actions.occurrenceKey(occurrence.reminderId, occurrence.scheduledAt),
                )}
                onMark={(selected, status) =>
                  actions.markReminder(selected.reminderId, selected.scheduledAt, status)
                }
              />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  function renderCountdowns() {
    if (view.countdowns.length === 0) return null;
    return (
      <section className={`${styles.section} ${styles.coming}`} aria-labelledby="coming-heading">
        <h2 id="coming-heading">Coming up</h2>
        <ul className={styles.countdowns}>
          {view.countdowns.map((countdown) => (
            <li key={`${countdown.kind}-${countdown.id}`}>
              <CountdownCard countdown={countdown} />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  function renderBody() {
    if (load.status === 'error') {
      return (
        <Notice
          variant="danger"
          action={
            <Button variant="secondary" onClick={load.reload}>
              Retry
            </Button>
          }
        >
          <p>Couldn&apos;t load today.</p>
          <p>{load.error}</p>
        </Notice>
      );
    }

    if (load.status === 'loading' || view === null) {
      return <Skeleton label="Loading today" count={4} />;
    }

    if (isEverythingEmpty(view)) {
      return (
        <EmptyState
          message="Nothing planned today. Add a habit or reminder."
          action={<LinkButton to="/habits">Add a habit</LinkButton>}
        />
      );
    }

    return (
      <div className={styles.layout}>
        <div className={styles.main}>
          {renderHabits()}
          {renderReminders()}
        </div>
        <div className={styles.side}>
          {renderNudges()}
          {renderClasses()}
          {renderCountdowns()}
        </div>
      </div>
    );
  }

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h1>Today</h1>
        {view && <p className={styles.date}>{formatDayHeading(view.date)}</p>}
      </header>
      {renderBody()}
    </section>
  );
}
