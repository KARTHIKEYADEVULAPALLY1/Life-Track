const { GoogleGenAI } = require('@google/genai');

const AppError = require('../utils/AppError');

// The only module that talks to Google Gemini and the only one that reads the key
// (docs/ARCHITECTURE.md section 8). It sends the file bytes with a fixed instruction:
// no user text and no account details go to the model. Nothing here logs the file,
// the instruction or the answer.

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

// Rejects after the time limit. The timer is returned so it can be cleared.
function startTimeout(ms) {
  let timer;
  const promise = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('Gemini timed out')), ms);
  });
  return { promise, timer };
}

// Sends the file to Gemini once (no retry) and returns the model's answer as text.
// Any failure, including the time limit, becomes a 502 with a message the user can read.
async function readPrescription(fileBuffer, mimeType) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const controller = new AbortController();
  const timeout = startTimeout(Number(process.env.GEMINI_TIMEOUT_MS));

  const request = ai.models.generateContent({
    model: process.env.GEMINI_MODEL,
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType, data: fileBuffer.toString('base64') } },
          { text: INSTRUCTION },
        ],
      },
    ],
    config: {
      responseMimeType: 'application/json',
      responseJsonSchema: RESPONSE_SCHEMA,
      abortSignal: controller.signal,
    },
  });

  try {
    const response = await Promise.race([request, timeout.promise]);
    return response.text;
  } catch {
    // The reason is not logged: it could contain parts of the document or the answer.
    controller.abort();
    throw new AppError(502, SERVICE_DOWN_MESSAGE);
  } finally {
    clearTimeout(timeout.timer);
  }
}

module.exports = { readPrescription, SERVICE_DOWN_MESSAGE };
