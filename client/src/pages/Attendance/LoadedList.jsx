import Button from '../../components/Button/Button.jsx';
import Notice from '../../components/Notice/Notice.jsx';
import Skeleton from '../../components/Skeleton/Skeleton.jsx';

// The loading and error states shared by the Timetable, Holidays and Exams tabs.
// load: the result of useLoad. noun: what is loading, for example "your timetable".
// children: what to show when the data is ready.
export default function LoadedList({ load, noun, children }) {
  if (load.status === 'loading') {
    return <Skeleton label={`Loading ${noun}`} count={2} />;
  }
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
        <p>Couldn&apos;t load {noun}.</p>
        <p>{load.error}</p>
      </Notice>
    );
  }
  return children;
}
