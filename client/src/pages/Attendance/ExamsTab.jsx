import { useState } from 'react';

import { listExams } from '../../api/studentData.js';
import Button from '../../components/Button/Button.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import useLoad from '../../hooks/useLoad.js';
import { formatDate } from '../../utils/reminderText.js';
import ExamForm from './ExamForm.jsx';
import LoadedList from './LoadedList.jsx';
import styles from './SetupTabs.module.css';

function describeCountdown(daysLeft) {
  if (daysLeft === 0) return 'Today';
  if (daysLeft === 1) return 'Tomorrow';
  return `${daysLeft} days left`;
}

// The Exams tab: countdown cards for upcoming exams, with add, edit and remove.
// subjects: [{ subjectId, subjectName }].
export default function ExamsTab({ subjects }) {
  const { showToast } = useToast();
  const load = useLoad(listExams);
  // null when closed; { exam } when open, where exam is null for "add".
  const [modal, setModal] = useState(null);

  function handleSaved(saved, isNew) {
    setModal(null);
    showToast({ message: isNew ? 'Exam added' : 'Exam saved' });
    load.refresh();
  }

  function handleDeleted() {
    setModal(null);
    showToast({ message: 'Exam removed' });
    load.refresh();
  }

  if (subjects.length === 0) {
    return <Notice variant="info">Add a subject first, then add its exam dates here.</Notice>;
  }

  return (
    <>
      <div className={styles.toolbar}>
        <Button onClick={() => setModal({ exam: null })}>Add exam</Button>
      </div>

      <LoadedList load={load} noun="your exams">
        {load.data && load.data.length === 0 ? (
          <EmptyState message="No upcoming exams. Add an exam date to see a countdown." />
        ) : (
          load.data && (
            <ul className={styles.list}>
              {load.data.map((exam) => (
                <li key={exam.id}>
                  <button
                    type="button"
                    className={styles.row}
                    aria-label={`Edit ${exam.subjectName} exam on ${formatDate(exam.date)}`}
                    onClick={() => setModal({ exam })}
                  >
                    <span className={styles.rowTitle}>{exam.subjectName}</span>
                    <span className={styles.countdown}>{describeCountdown(exam.daysLeft)}</span>
                    <span className={styles.rowDetail}>{formatDate(exam.date)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )
        )}
      </LoadedList>

      {modal && (
        <Modal title={modal.exam ? 'Edit exam' : 'Add exam'} onClose={() => setModal(null)}>
          <ExamForm
            exam={modal.exam}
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
