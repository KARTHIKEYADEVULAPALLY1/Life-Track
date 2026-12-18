import { useEffect, useRef, useState } from 'react';

import { getDay, getStats, markClass } from '../../api/attendance.js';
import Button from '../../components/Button/Button.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import Skeleton from '../../components/Skeleton/Skeleton.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate } from '../../utils/reminderText.js';
import styles from './AttendancePage.module.css';
import ClassRow from './ClassRow.jsx';
import OverallCard from './OverallCard.jsx';
import SubjectStatsCard from './SubjectStatsCard.jsx';
import WhatIfPlanner from './WhatIfPlanner.jsx';

// A unique name for one class on one date, used to block a second tap while one is in flight.
const classKey = (slotId, date) => `${slotId}|${date}`;

export default function AttendancePage() {
  const { showToast } = useToast();
  // status: 'loading' | 'error' | 'ready'
  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [stats, setStats] = useState(null);
  const [day, setDay] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  // The classes with a request still on its way.
  const [busyKeys, setBusyKeys] = useState([]);
  // The subject the what-if planner is open on, or null when it is closed.
  const [plannerSubjectId, setPlannerSubjectId] = useState(null);

  // The newest day, for code that runs after a tap and must not see an old copy.
  const dayRef = useRef(day);
  dayRef.current = day;
  const busyRef = useRef(new Set());

  useEffect(() => {
    // "cancelled" stops an old request from overwriting a newer one.
    let cancelled = false;
    async function load() {
      try {
        const [statsData, dayData] = await Promise.all([getStats(), getDay()]);
        if (cancelled) return;
        setStats(statsData);
        setDay(dayData);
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

  function changeClassStatus(slotId, newStatus) {
    setDay((current) => ({
      ...current,
      classes: current.classes.map((item) =>
        item.slotId === slotId ? { ...item, status: newStatus } : item,
      ),
    }));
  }

  // The percentages change with every mark, so they are read again from the server.
  async function refreshStats() {
    try {
      setStats(await getStats());
    } catch (error) {
      showToast({ variant: 'error', message: `Couldn't refresh the figures. ${error.message}` });
    }
  }

  // The one-tap action. The screen changes at once; if the save fails it is taken back.
  // announce: show the Undo toast (not for the Undo itself).
  async function markSlot(slotId, newStatus, announce = true) {
    const date = dayRef.current.date;
    const item = dayRef.current.classes.find((candidate) => candidate.slotId === slotId);
    const key = classKey(slotId, date);
    // A second tap while the first is still on its way does nothing.
    if (!item || busyRef.current.has(key)) return;

    busyRef.current.add(key);
    setBusyKeys([...busyRef.current]);
    const before = item.status;
    changeClassStatus(slotId, newStatus);

    try {
      await markClass(slotId, date, newStatus);
      await refreshStats();
      if (announce) {
        showToast({
          message: `${item.subjectName} marked ${newStatus}`,
          actionLabel: 'Undo',
          onAction: () => markSlot(slotId, null, false),
        });
      }
    } catch (error) {
      changeClassStatus(slotId, before);
      showToast({
        variant: 'error',
        message: error.message,
        actionLabel: 'Retry',
        onAction: () => markSlot(slotId, newStatus, announce),
      });
    } finally {
      busyRef.current.delete(key);
      setBusyKeys([...busyRef.current]);
    }
  }

  function handleMark(item, newStatus) {
    markSlot(item.slotId, newStatus);
  }

  function renderToday() {
    return (
      <section className={styles.group} aria-labelledby="today-heading">
        <h2 id="today-heading">Today&apos;s classes</h2>
        <p className={styles.muted}>{formatDate(day.date)}</p>
        {day.holiday ? (
          <Notice variant="info">
            Today is a holiday{day.holiday.label ? `: ${day.holiday.label}` : ''}. No classes are
            counted.
          </Notice>
        ) : day.classes.length === 0 ? (
          <p className={styles.muted}>No classes today.</p>
        ) : (
          <ul className={styles.list}>
            {day.classes.map((item) => (
              <li key={item.slotId}>
                <ClassRow
                  item={item}
                  busy={busyKeys.includes(classKey(item.slotId, day.date))}
                  onMark={handleMark}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  function renderSubjects() {
    return (
      <section className={styles.group} aria-labelledby="subjects-heading">
        <h2 id="subjects-heading">Subjects</h2>
        <ul className={styles.list}>
          {stats.subjects.map((subject) => (
            <li key={subject.subjectId}>
              <SubjectStatsCard
                subject={subject}
                threshold={stats.threshold}
                onWhatIf={setPlannerSubjectId}
              />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  function renderBody() {
    if (status === 'loading') {
      return <Skeleton label="Loading your attendance" />;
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
          <p>Couldn&apos;t load your attendance.</p>
          <p>{loadError}</p>
        </Notice>
      );
    }

    if (stats.subjects.length === 0) {
      return <EmptyState message="Add your timetable to see attendance." />;
    }

    return (
      <>
        <OverallCard overall={stats.overall} threshold={stats.threshold} />
        {renderToday()}
        {renderSubjects()}
      </>
    );
  }

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h1>Attendance</h1>
      </header>

      {renderBody()}

      {plannerSubjectId && (
        <Modal title="What if I skip…" onClose={() => setPlannerSubjectId(null)}>
          <WhatIfPlanner subjects={stats.subjects} initialSubjectId={plannerSubjectId} />
        </Modal>
      )}
    </section>
  );
}
