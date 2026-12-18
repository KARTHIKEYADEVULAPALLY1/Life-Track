import { apiRequest } from './client.js';

// Calls for docs/API.md sections 6 to 8 and 10: subjects, timetable, holidays, exams.

export async function createSubject(name) {
  const { data } = await apiRequest('/subjects', { method: 'POST', body: { name } });
  return data.subject;
}

export async function updateSubject(id, name) {
  const { data } = await apiRequest(`/subjects/${id}`, { method: 'PATCH', body: { name } });
  return data.subject;
}

// Also deletes the subject's classes, attendance records and exams.
export async function deleteSubject(id) {
  await apiRequest(`/subjects/${id}`, { method: 'DELETE' });
}

export async function listSlots() {
  const { data } = await apiRequest('/timetable');
  return data.slots;
}

export async function createSlot(values) {
  const { data } = await apiRequest('/timetable', { method: 'POST', body: values });
  return data.slot;
}

export async function updateSlot(id, values) {
  const { data } = await apiRequest(`/timetable/${id}`, { method: 'PATCH', body: values });
  return data.slot;
}

export async function deleteSlot(id) {
  await apiRequest(`/timetable/${id}`, { method: 'DELETE' });
}

export async function listHolidays() {
  const { data } = await apiRequest('/holidays');
  return data.holidays;
}

export async function createHoliday(values) {
  const { data } = await apiRequest('/holidays', { method: 'POST', body: values });
  return data.holiday;
}

export async function updateHoliday(id, values) {
  const { data } = await apiRequest(`/holidays/${id}`, { method: 'PATCH', body: values });
  return data.holiday;
}

export async function deleteHoliday(id) {
  await apiRequest(`/holidays/${id}`, { method: 'DELETE' });
}

// Exams from today onward, each with daysLeft.
export async function listExams() {
  const { data } = await apiRequest('/exams');
  return data.exams;
}

export async function createExam(values) {
  const { data } = await apiRequest('/exams', { method: 'POST', body: values });
  return data.exam;
}

export async function updateExam(id, values) {
  const { data } = await apiRequest(`/exams/${id}`, { method: 'PATCH', body: values });
  return data.exam;
}

export async function deleteExam(id) {
  await apiRequest(`/exams/${id}`, { method: 'DELETE' });
}
