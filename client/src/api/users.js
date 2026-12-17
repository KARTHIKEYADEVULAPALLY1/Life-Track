import { apiRequest } from './client.js';

// Calls for docs/API.md section 3. Each returns the updated user.

export async function completeOnboarding({ mealTimes, profiles }) {
  const body = { mealTimes, profiles };
  const { data } = await apiRequest('/users/me/onboarding', { method: 'PUT', body });
  return data.user;
}

export async function updateSettings(changes) {
  const { data } = await apiRequest('/users/me', { method: 'PATCH', body: changes });
  return data.user;
}
