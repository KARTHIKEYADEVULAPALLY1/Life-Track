import { useState } from 'react';

import { listHolidays } from '../../api/studentData.js';
import Button from '../../components/Button/Button.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { formatDate } from '../../utils/reminderText.js';
import HolidayForm from './HolidayForm.jsx';
import LoadedList from './LoadedList.jsx';
import styles from './SetupTabs.module.css';

// "24 Dec 2026" for one day, "24 Dec 2026 to 26 Dec 2026" for a range.
function describeDates(holiday) {
  if (holiday.endDate === holiday.startDate) return formatDate(holiday.startDate);
  return `${formatDate(holiday.startDate)} to ${formatDate(holiday.endDate)}`;
}

// The Holidays tab: days with no classes, with add, edit and remove.
// onChanged: tells the page to read its figures again (holidays change the percentages).
export default function HolidaysTab({ onChanged }) {
  const { showToast } = useToast();
  const load = useLoad(listHolidays);
  // null when closed; { holiday } when open, where holiday is null for "add".
  const [modal, setModal] = useState(null);

  function handleSaved(saved, isNew) {
    setModal(null);
    showToast({ message: isNew ? 'Holiday added' : 'Holiday saved' });
    load.refresh();
    onChanged();
  }

  function handleDeleted() {
    setModal(null);
    showToast({ message: 'Holiday removed' });
    load.refresh();
    onChanged();
  }

  return (
    <>
      <div className={styles.toolbar}>
        <Button onClick={() => setModal({ holiday: null })}>Add holiday</Button>
      </div>

      <LoadedList load={load} noun="your holidays">
        {load.data && load.data.length === 0 ? (
          <EmptyState message="No holidays yet. Add days with no classes so they are not counted." />
        ) : (
          load.data && (
            <ul className={styles.list}>
              {load.data.map((holiday) => (
                <li key={holiday.id}>
                  <button
                    type="button"
                    className={styles.row}
                    aria-label={`Edit holiday ${holiday.label || describeDates(holiday)}`}
                    onClick={() => setModal({ holiday })}
                  >
                    <span className={styles.rowTitle}>{holiday.label || 'Holiday'}</span>
                    <span className={styles.rowDetail}>{describeDates(holiday)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )
        )}
      </LoadedList>

      {modal && (
        <Modal
          title={modal.holiday ? 'Edit holiday' : 'Add holiday'}
          onClose={() => setModal(null)}
        >
          <HolidayForm
            holiday={modal.holiday}
            onSaved={handleSaved}
            onDeleted={handleDeleted}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}
    </>
  );
}
