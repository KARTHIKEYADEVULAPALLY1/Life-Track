import { apiRequest } from './client.js';

// Calls for docs/API.md section 11.

// Returns { date, habits, holiday, classes, reminders, countdowns, nudges }: everything
// the Today page shows, in one call.
export async function getToday() {
  const { data } = await apiRequest('/dashboard/today');
  return data;
}
