import { apiRequest } from './client.js';

// Calls for docs/API.md section 5.

// Returns every reminder, each with its calculated stock (medicine only).
export async function listReminders() {
  const { data } = await apiRequest('/reminders');
  return data.reminders;
}

// Returns { date, occurrences }: every occurrence on that day (default today) with its status.
export async function listOccurrences(date) {
  const query = date ? `?date=${date}` : '';
  const { data } = await apiRequest(`/reminders/occurrences${query}`);
  return data;
}

// Returns { reminder, recentEvents }.
export async function getReminder(id) {
  const { data } = await apiRequest(`/reminders/${id}`);
  return data;
}

export async function createReminder(values) {
  const { data } = await apiRequest('/reminders', { method: 'POST', body: values });
  return data.reminder;
}

export async function updateReminder(id, changes) {
  const { data } = await apiRequest(`/reminders/${id}`, { method: 'PATCH', body: changes });
  return data.reminder;
}

export async function deleteReminder(id) {
  await apiRequest(`/reminders/${id}`, { method: 'DELETE' });
}

// The one-tap action. status: 'done' | 'skipped' | 'pending' (Undo).
// Returns { reminderId, scheduledAt, status, stock }.
export async function setReminderEvent(id, scheduledAt, status) {
  const { data } = await apiRequest(`/reminders/${id}/events`, {
    method: 'PUT',
    body: { scheduledAt, status },
  });
  return data;
}

// The .ics file is not JSON, so it is a plain link: the browser downloads it and sends
// the session cookie, because the app and the API share one origin.
export function icsUrl(id) {
  return `/api/reminders/${id}/ics`;
}
