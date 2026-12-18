const AppError = require('../utils/AppError');

// The only module that talks to Google Gemini and the only one that reads the key
// (docs/ARCHITECTURE.md section 8). It sends the file bytes with a fixed instruction:
// no user text and no account details go to the model. Nothing here logs the file,
// the instruction or the answer.
// It calls Gemini's REST endpoint with Node's built-in fetch, not Google's SDK: on the
// development machine the SDK's promise never settled, so every reading timed out as a 502.

const INSTRUCTION =
  'This is a photo or scan of a medical prescription. List every medicine on it. ' +
  'For each medicine give: name; dose (for example "500 mg"), or an empty string if not shown; ' +
  'frequencyPerDay, how many times a day it is taken (1 to 4); ' +
  'foodTiming, one of "before", "after", "bedtime" or "none"; ' +
  'durationDays, how many days to take it, or null if not shown; ' +
  'notes, any other short instruction, or an empty string. ' +
  'Copy only what the document says. If nothing is readable, return an empty list.';

// The shape the model must answer in (JSON Schema).
const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    medicines: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          dose: { type: 'string' },
          frequencyPerDay: { type: 'integer' },
          foodTiming: { type: 'string', enum: ['before', 'after', 'bedtime', 'none'] },
          durationDays: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
          notes: { type: 'string' },
        },
        required: ['name', 'dose', 'frequencyPerDay', 'foodTiming', 'durationDays', 'notes'],
      },
    },
  },
  required: ['medicines'],
};

const SERVICE_DOWN_MESSAGE = 'Try again later.';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

function buildRequestBody(fileBuffer, mimeType) {
  return {
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType, data: fileBuffer.toString('base64') } },
          { text: INSTRUCTION },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseJsonSchema: RESPONSE_SCHEMA,
    },
  };
}

// The model's answer is the text of the first candidate. A blocked or empty answer gives "",
// which the medical service treats like any answer that is not valid JSON.
function answerText(body) {
  const parts = body.candidates?.[0]?.content?.parts || [];
  return parts.map((part) => part.text || '').join('');
}

// Only in development: one line that says why Google refused, to help find the cause.
// It holds the status and Google's own error text, never the key, the file, the
// instruction or a successful answer.
function logGeminiError(status, message) {
  if (process.env.NODE_ENV !== 'development') return;
  console.error(`Gemini error: ${status} ${String(message).slice(0, 300)}`);
}

// Google's error answer is JSON: { error: { code, message, status } }.
async function readGoogleErrorMessage(response) {
  try {
    const body = await response.json();
    return body?.error?.message || '(no message)';
  } catch (error) {
    // Only the error's name: its message could quote the body.
    return `(the error body could not be read: ${error.name})`;
  }
}

// Sends the file to Gemini once (no retry) and returns the model's answer as text.
// Any failure, including the time limit and an error status from Google, becomes a 502
// with a message the user can read.
async function readPrescription(fileBuffer, mimeType) {
  const url = `${GEMINI_URL}/${encodeURIComponent(process.env.GEMINI_MODEL)}:generateContent`;

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify(buildRequestBody(fileBuffer, mimeType)),
      // Aborts the request when the time limit passes.
      signal: AbortSignal.timeout(Number(process.env.GEMINI_TIMEOUT_MS)),
    });
  } catch (error) {
    // No answer at all: a network failure or the time limit.
    logGeminiError('no response', `${error.name}: ${error.message}`);
    throw new AppError(502, SERVICE_DOWN_MESSAGE);
  }

  if (!response.ok) {
    logGeminiError(response.status, await readGoogleErrorMessage(response));
    throw new AppError(502, SERVICE_DOWN_MESSAGE);
  }

  try {
    return answerText(await response.json());
  } catch {
    // The reason is not logged: it could contain parts of the answer.
    throw new AppError(502, SERVICE_DOWN_MESSAGE);
  }
}

module.exports = { readPrescription, SERVICE_DOWN_MESSAGE };
