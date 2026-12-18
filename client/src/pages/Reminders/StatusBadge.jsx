import Badge from '../../components/Badge/Badge.jsx';
import { checkIcon, missedIcon, skipIcon } from './ReminderIcons.jsx';

// The state of one occurrence, as words and an icon. Pending shows nothing.
export default function StatusBadge({ status }) {
  if (status === 'done') {
    return (
      <Badge tone="success" icon={checkIcon}>
        Done
      </Badge>
    );
  }
  if (status === 'skipped') {
    return (
      <Badge tone="neutral" icon={skipIcon}>
        Skipped
      </Badge>
    );
  }
  if (status === 'missed') {
    return (
      <Badge tone="danger" icon={missedIcon}>
        Missed
      </Badge>
    );
  }
  return null;
}
