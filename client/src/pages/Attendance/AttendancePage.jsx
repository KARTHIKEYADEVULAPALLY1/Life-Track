import { useEffect, useRef, useState } from 'react';

import { getDay, getStats, markClass } from '../../api/attendance.js';
import Button from '../../components/Button/Button.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import Skeleton from '../../components/Skeleton/Skeleton.jsx';
import Tabs from '../../components/Tabs/Tabs.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate } from '../../utils/reminderText.js';
import styles from './AttendancePage.module.css';
import ClassRow from './ClassRow.jsx';
import ExamsTab from './ExamsTab.jsx';
import HolidaysTab from './HolidaysTab.jsx';
import OverallCard from './OverallCard.jsx';
import SubjectsTab from './SubjectsTab.jsx';
import TimetableTab from './TimetableTab.jsx';
import WhatIfPlanner from './WhatIfPlanner.jsx';

const TABS = [
  { id: 'subjects', label: 'Subjects' },
  { id: 'timetable', label: 'Timetable' },
  { id: 'holidays', label: 'Holidays' },
  { id: 'exams', label: 'Exams' },
];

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
  const [tab, setTab] = useState('subjects');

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

  // After a subject, class or holiday changes, the figures and today's classes are read
  // again without showing the loading state.
  async function refreshOverview() {
    try {
      const [statsData, dayData] = await Promise.all([getStats(), getDay()]);
      setStats(statsData);
      setDay(dayData);
    } catch (error) {
      showToast({ variant: 'error', message: `Couldn't refresh the page. ${error.message}` });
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

  function renderTab() {
    if (tab === 'subjects') {
      return (
        <SubjectsTab stats={stats} onWhatIf={setPlannerSubjectId} onChanged={refreshOverview} />
      );
    }
    if (tab === 'timetable') {
      return <TimetableTab subjects={stats.subjects} onChanged={refreshOverview} />;
    }
    if (tab === 'holidays') {
      return <HolidaysTab onChanged={refreshOverview} />;
    }
    return <ExamsTab subjects={stats.subjects} />;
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

    return (
      <>
        {stats.subjects.length === 0 ? (
          <EmptyState message="Add your timetable to see attendance." />
        ) : (
          <>
            <OverallCard overall={stats.overall} threshold={stats.threshold} />
            {renderToday()}
          </>
        )}
        <Tabs tabs={TABS} selected={tab} onSelect={setTab}>
          {renderTab()}
        </Tabs>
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
