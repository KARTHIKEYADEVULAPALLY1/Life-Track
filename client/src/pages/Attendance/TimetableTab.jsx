import { useState } from 'react';

import { listSlots } from '../../api/studentData.js';
import Button from '../../components/Button/Button.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { WEEK_DAYS } from '../../utils/reminderText.js';
import LoadedList from './LoadedList.jsx';
import SlotForm from './SlotForm.jsx';
import styles from './SetupTabs.module.css';

// The Timetable tab: the week's classes grouped by day, with add, edit and remove.
// subjects: [{ subjectId, subjectName }]. onChanged: tells the page to read its figures again.
export default function TimetableTab({ subjects, onChanged }) {
  const { showToast } = useToast();
  const load = useLoad(listSlots);
  // null when closed; { slot } when open, where slot is null for "add".
  const [modal, setModal] = useState(null);

  function handleSaved(saved, isNew) {
    setModal(null);
    showToast({ message: isNew ? 'Class added' : 'Class saved' });
    load.refresh();
    onChanged();
  }

  function handleDeleted() {
    setModal(null);
    showToast({ message: 'Class removed' });
    load.refresh();
    onChanged();
  }

  if (subjects.length === 0) {
    return <Notice variant="info">Add a subject first, then add its classes here.</Notice>;
  }

  function renderDays(slots) {
    return WEEK_DAYS.map((day) => {
      const daySlots = slots.filter((slot) => slot.dayOfWeek === day.value);
      if (daySlots.length === 0) return null;
      return (
        <section key={day.value} className={styles.group} aria-label={day.name}>
          <h3>{day.name}</h3>
          <ul className={styles.list}>
            {daySlots.map((slot) => (
              <li key={slot.id}>
                <button
                  type="button"
                  className={styles.row}
                  aria-label={`Edit ${slot.subjectName} on ${day.name} at ${slot.startTime}`}
                  onClick={() => setModal({ slot })}
                >
                  <span className={styles.rowTitle}>{slot.subjectName}</span>
                  <span className={styles.rowDetail}>
                    {slot.startTime}–{slot.endTime}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      );
    });
  }

  return (
    <>
      <div className={styles.toolbar}>
        <Button onClick={() => setModal({ slot: null })}>Add class</Button>
      </div>

      <LoadedList load={load} noun="your timetable">
        {load.data && load.data.length === 0 ? (
          <EmptyState message="Your timetable is empty. Add the classes you have each week." />
        ) : (
          load.data && renderDays(load.data)
        )}
      </LoadedList>

      {modal && (
        <Modal title={modal.slot ? 'Edit class' : 'Add class'} onClose={() => setModal(null)}>
          <SlotForm
            slot={modal.slot}
            subjects={subjects}
            onSaved={handleSaved}
            onDeleted={handleDeleted}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}
    </>
  );
}
