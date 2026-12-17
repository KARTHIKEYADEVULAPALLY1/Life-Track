// The one place the app talks to the server.
// Every server response is { success, data, message } (docs/API.md section 1).

const GENERIC_MESSAGE = 'Something went wrong. Please try again.';
const OFFLINE_MESSAGE = 'Cannot reach the server. Check your connection and try again.';

// Thrown for every failed request, so callers handle one kind of error.
// status: the HTTP status, or 0 when the server could not be reached.
// fields: field name -> message, for validation errors; otherwise null.
export class ApiError extends Error {
  constructor(status, message, fields = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

// A response with no JSON body (for example when the server is down and the
// proxy answers) is treated as "no payload", which apiRequest turns into an ApiError.
async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

// Calls /api + path and returns { data, message } on success.
// Example: const { data } = await apiRequest('/habits', { method: 'POST', body: habit });
export async function apiRequest(path, { method = 'GET', body } = {}) {
  const options = {
    method,
    // Send the session cookie. The app and the API share one origin.
    credentials: 'same-origin',
    // Always ask the server and never reuse a saved answer. This also means the
    // browser never sends "If-None-Match", so it can never get an empty 304 back.
    cache: 'no-store',
    headers: {},
  };

  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch {
    throw new ApiError(0, OFFLINE_MESSAGE);
  }

  const payload = await readJson(response);

  if (!response.ok || !payload || payload.success !== true) {
    const message = payload?.message || GENERIC_MESSAGE;
    const fields = payload?.data?.fields || null;
    throw new ApiError(response.status, message, fields);
  }

  return { data: payload.data, message: payload.message };
}
