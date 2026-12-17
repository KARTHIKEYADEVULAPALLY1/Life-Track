import { apiRequest } from './client.js';

// Calls for docs/API.md section 2. Each returns the signed-in user, except logOut.

export async function fetchCurrentUser() {
  const { data } = await apiRequest('/auth/me');
  return data.user;
}

export async function registerAccount({ name, email, password, timeZone, ageConfirmed }) {
  const body = { name, email, password, timeZone, ageConfirmed };
  const { data } = await apiRequest('/auth/register', { method: 'POST', body });
  return data.user;
}

export async function logIn({ email, password }) {
  const { data } = await apiRequest('/auth/login', { method: 'POST', body: { email, password } });
  return data.user;
}

export async function logOut() {
  await apiRequest('/auth/logout', { method: 'POST' });
}
