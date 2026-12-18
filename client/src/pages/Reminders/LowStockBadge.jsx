import Badge from '../../components/Badge/Badge.jsx';
import { warningIcon } from './ReminderIcons.jsx';

// Shown when the medicine will run out within the warning limit (3 days by default).
export default function LowStockBadge({ stock }) {
  if (!stock || !stock.low) return null;
  return (
    <Badge tone="warning" icon={warningIcon}>
      {stock.current === 0 ? 'Out of stock' : 'Low stock'}
    </Badge>
  );
}
