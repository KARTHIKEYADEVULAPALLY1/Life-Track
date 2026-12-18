// Words and groupings for reminders. Pure functions, no network.

export const CATEGORY_LABELS = {
  medicine: 'Medicine',
  skincare: 'Skincare',
  haircare: 'Haircare',
  gym: 'Gym',
  booking: 'Booking',
  other: 'Other',
};

export const CATEGORY_OPTIONS = Object.keys(CATEGORY_LABELS).map((value) => ({
  value,
  label: CATEGORY_LABELS[value],
}));

// The filter chips (DESIGN.md, Reminders page). Care covers skincare and haircare.
export const FILTERS = [
  { id: 'all', label: 'All', categories: null },
  { id: 'medicine', label: 'Medicine', categories: ['medicine'] },
  { id: 'care', label: 'Care', categories: ['skincare', 'haircare'] },
  { id: 'gym', label: 'Gym', categories: ['gym'] },
  { id: 'bookings', label: 'Bookings', categories: ['booking'] },
  { id: 'other', label: 'Other', categories: ['other'] },
];

export function matchesFilter(category, filterId) {
  const filter = FILTERS.find((item) => item.id === filterId);
  return filter.categories === null || filter.categories.includes(category);
}

// The colour family of a category (DESIGN.md section 2).
export function categoryTone(category) {
  if (category === 'medicine') return 'medicine';
  if (category === 'skincare' || category === 'haircare') return 'care';
  if (category === 'booking') return 'bookings';
  return 'neutral';
}

// Monday first, as the day chips are shown. 0 = Sunday, as the API sends it.
export const WEEK_DAYS = [
  { value: 1, letter: 'M', name: 'Monday', short: 'Mon' },
  { value: 2, letter: 'T', name: 'Tuesday', short: 'Tue' },
  { value: 3, letter: 'W', name: 'Wednesday', short: 'Wed' },
  { value: 4, letter: 'T', name: 'Thursday', short: 'Thu' },
  { value: 5, letter: 'F', name: 'Friday', short: 'Fri' },
  { value: 6, letter: 'S', name: 'Saturday', short: 'Sat' },
  { value: 0, letter: 'S', name: 'Sunday', short: 'Sun' },
];

// ['a', 'b', 'c'] -> "a, b and c"
function joinWithAnd(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

// "2026-12-19" -> "19 Dec 2026"
export function formatDate(dateString) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// An ISO moment -> "20 Dec 2026, 14:30" in the browser's time zone.
export function formatMoment(isoString) {
  return new Date(isoString).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function describeDays(daysOfWeek) {
  if (daysOfWeek.length === 7) return 'Every day';
  const chosen = WEEK_DAYS.filter((day) => daysOfWeek.includes(day.value));
  const isWeekdays = chosen.length === 5 && chosen.every((day) => day.value >= 1 && day.value <= 5);
  if (isWeekdays) return 'Every weekday';
  return `Every ${joinWithAnd(chosen.map((day) => day.short))}`;
}

// "Every day at 08:30 and 20:30" or "Once, on 20 Dec 2026, 14:30".
export function describeSchedule(reminder) {
  if (reminder.type === 'oneTime') return `Once, on ${formatMoment(reminder.oneTimeAt)}`;
  const times = joinWithAnd(reminder.timesOfDay);
  const end = reminder.endDate ? `, until ${formatDate(reminder.endDate)}` : '';
  return `${describeDays(reminder.daysOfWeek)} at ${times}${end}`;
}

// "5 tablets left, about 2 days" or "5 tablets left" for a one-time reminder.
export function describeStock(stock) {
  const tablets = `${stock.current} ${stock.current === 1 ? 'tablet' : 'tablets'} left`;
  if (stock.daysLeft === null) return tablets;
  return `${tablets}, about ${stock.daysLeft} ${stock.daysLeft === 1 ? 'day' : 'days'}`;
}
