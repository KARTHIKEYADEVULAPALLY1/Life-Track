import { apiRequest } from './client.js';

// Calls for docs/API.md section 9.

// Returns { threshold, overall, subjects }: the figures for all classes and for each subject.
export async function getStats() {
  const { data } = await apiRequest('/attendance/stats');
  return data;
}

// Returns { date, holiday, classes } for one day (default today).
export async function getDay(date) {
  const query = date ? `?date=${date}` : '';
  const { data } = await apiRequest(`/attendance/today${query}`);
  return data;
}

// The one-tap action. status: 'attended' | 'absent' | 'cancelled' | null (Undo).
export async function markClass(slotId, date, status) {
  const { data } = await apiRequest('/attendance/mark', {
    method: 'PUT',
    body: { slotId, date, status },
  });
  return data;
}

// The what-if planner. Changes nothing on the server.
export async function simulateSkips(subjectId, skip) {
  const { data } = await apiRequest(`/attendance/simulate?subjectId=${subjectId}&skip=${skip}`);
  return data;
}
