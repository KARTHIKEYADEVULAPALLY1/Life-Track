import { apiRequest } from './client.js';

// Calls for docs/API.md section 12 (prescription reading).

// Sends one file to be read. Returns { fileDeleted, medicines }: a draft only, nothing is saved.
export async function extractMedicines(file) {
  const form = new FormData();
  form.append('file', file);
  const { data } = await apiRequest('/medical/extract', { method: 'POST', body: form });
  return data;
}

// Returns the clock times for a frequency and food timing, from the user's meal times.
export async function suggestTimes(frequencyPerDay, foodTiming) {
  const query = new URLSearchParams({ frequencyPerDay, foodTiming });
  const { data } = await apiRequest(`/medical/suggest-times?${query}`);
  return data.suggestedTimes;
}

// Creates one recurring medicine reminder per reviewed row. Returns the reminders.
export async function confirmMedicines(medicines) {
  const { data } = await apiRequest('/medical/confirm', { method: 'POST', body: { medicines } });
  return data.reminders;
}
