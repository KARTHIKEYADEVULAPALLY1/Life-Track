import { useState } from 'react';

import Button from '../../components/Button/Button.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import styles from './SetupTabs.module.css';
import SubjectForm from './SubjectForm.jsx';
import SubjectStatsCard from './SubjectStatsCard.jsx';

// The Subjects tab: one card per subject with its figures, and add, rename and delete.
// stats: the page's attendance figures. onChanged: tells the page to read them again.
export default function SubjectsTab({ stats, onWhatIf, onChanged }) {
  const { showToast } = useToast();
  // null when closed; { subject } when open, where subject is null for "add".
  const [modal, setModal] = useState(null);

  function handleSaved(saved, isNew) {
    setModal(null);
    showToast({ message: isNew ? 'Subject added' : 'Subject saved' });
    onChanged();
  }

  function handleDeleted(deleted) {
    setModal(null);
    showToast({ message: `${deleted.subjectName} deleted` });
    onChanged();
  }

  return (
    <>
      <div className={styles.toolbar}>
        <Button onClick={() => setModal({ subject: null })}>Add subject</Button>
      </div>

      {stats.subjects.length === 0 ? (
        <EmptyState message="You have no subjects yet. Add one, then add its classes in Timetable." />
      ) : (
        <ul className={styles.list}>
          {stats.subjects.map((subject) => (
            <li key={subject.subjectId}>
              <SubjectStatsCard
                subject={subject}
                threshold={stats.threshold}
                onWhatIf={onWhatIf}
                onEdit={(selected) => setModal({ subject: selected })}
              />
            </li>
          ))}
        </ul>
      )}

      {modal && (
        <Modal
          title={modal.subject ? 'Edit subject' : 'Add subject'}
          onClose={() => setModal(null)}
        >
          <SubjectForm
            subject={modal.subject}
            onSaved={handleSaved}
            onDeleted={handleDeleted}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}
    </>
  );
}
