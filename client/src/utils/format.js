// Shows a count the way a person writes it: 5, 2.5, never 2.5000000000000004.
export function formatNumber(value) {
  return String(Math.round(value * 100) / 100);
}

// "2026-12-18" -> "Friday, 18 December"
export function formatDayHeading(dateString) {
  return new Date(`${dateString}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}
