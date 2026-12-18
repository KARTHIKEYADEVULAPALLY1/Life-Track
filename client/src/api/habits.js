import { apiRequest } from './client.js';

// Calls for docs/API.md section 4.

// Returns { date, habits }: today's date on the server, and each active habit with
// its count for that day, whether the target is met, and its streak.
export async function listHabits() {
  const { data } = await apiRequest('/habits');
  return data;
}

export async function createHabit({ name, unit, dailyTarget }) {
  const body = { name, unit, dailyTarget };
  const { data } = await apiRequest('/habits', { method: 'POST', body });
  return data.habit;
}

export async function updateHabit(id, changes) {
  const { data } = await apiRequest(`/habits/${id}`, { method: 'PATCH', body: changes });
  return data.habit;
}

export async function deleteHabit(id) {
  await apiRequest(`/habits/${id}`, { method: 'DELETE' });
}

// The one-tap action: adds delta to today's count. Returns { count, targetMet, streak, ... }.
export async function logHabit(id, delta) {
  const { data } = await apiRequest(`/habits/${id}/logs`, { method: 'POST', body: { delta } });
  return data;
}

// Correction: sets the exact count for a day.
export async function setHabitCount(id, date, count) {
  const { data } = await apiRequest(`/habits/${id}/logs/${date}`, {
    method: 'PUT',
    body: { count },
  });
  return data;
}
