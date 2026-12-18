const { readPrescription } = require('../../src/services/geminiClient');

// fetch is replaced by a fake: these tests never reach Google.

const FILE = Buffer.from('%PDF-1.7 sample');

// A Gemini REST answer whose text is the given string.
function geminiAnswer(text, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({ candidates: [{ content: { role: 'model', parts: [{ text }] } }] }),
  };
}

let fetchStub;

beforeEach(() => {
  fetchStub = jest.spyOn(global, 'fetch');
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('sends the file bytes with a fixed instruction and asks for JSON', async () => {
  fetchStub.mockResolvedValue(geminiAnswer('{"medicines":[]}'));

  const text = await readPrescription(FILE, 'application/pdf');

  expect(text).toBe('{"medicines":[]}');
  expect(fetchStub).toHaveBeenCalledTimes(1);
  const [url, options] = fetchStub.mock.calls[0];
  expect(url).toBe(
    `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL}:generateContent`,
  );
  expect(options.method).toBe('POST');
  expect(options.headers['x-goog-api-key']).toBe(process.env.GEMINI_API_KEY);

  const body = JSON.parse(options.body);
  const [filePart, textPart] = body.contents[0].parts;
  expect(filePart.inlineData).toEqual({
    mimeType: 'application/pdf',
    data: FILE.toString('base64'),
  });
  expect(typeof textPart.text).toBe('string');
  expect(body.generationConfig.responseMimeType).toBe('application/json');
  expect(body.generationConfig.responseJsonSchema.required).toEqual(['medicines']);
});

test('the key goes only in the header, never in the URL or the body', async () => {
  fetchStub.mockResolvedValue(geminiAnswer('{"medicines":[]}'));

  await readPrescription(FILE, 'image/png');

  const [url, options] = fetchStub.mock.calls[0];
  expect(url).not.toContain(process.env.GEMINI_API_KEY);
  expect(options.body).not.toContain(process.env.GEMINI_API_KEY);
});

test('joins the text parts of the first candidate', async () => {
  fetchStub.mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: '{"medicines":' }, { text: '[]}' }] } }],
    }),
  });

  expect(await readPrescription(FILE, 'image/png')).toBe('{"medicines":[]}');
});

test('an answer with no candidates (for example blocked) gives empty text', async () => {
  fetchStub.mockResolvedValue({ ok: true, status: 200, json: async () => ({}) });

  expect(await readPrescription(FILE, 'image/png')).toBe('');
});

test('a network error becomes 502 "Try again later." and is tried only once', async () => {
  fetchStub.mockRejectedValue(new TypeError('fetch failed'));

  await expect(readPrescription(FILE, 'image/png')).rejects.toMatchObject({
    statusCode: 502,
    message: 'Try again later.',
  });
  expect(fetchStub).toHaveBeenCalledTimes(1);
});

test.each([400, 403, 429, 500, 503])(
  'an error status %i from Gemini becomes 502 and is tried only once',
  async (status) => {
    fetchStub.mockResolvedValue(geminiAnswer('', status));

    await expect(readPrescription(FILE, 'image/png')).rejects.toMatchObject({
      statusCode: 502,
      message: 'Try again later.',
    });
    expect(fetchStub).toHaveBeenCalledTimes(1);
  },
);

test('the request carries a GEMINI_TIMEOUT_MS time limit; when it fires the answer is 502', async () => {
  const timeoutSpy = jest.spyOn(AbortSignal, 'timeout');
  // A request that only ends when its signal aborts, as fetch does.
  fetchStub.mockImplementation(
    (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
      }),
  );
  // A short limit, so the real timer fires quickly.
  timeoutSpy.mockImplementation(() => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(new Error('timed out')), 10);
    return controller.signal;
  });

  await expect(readPrescription(FILE, 'image/jpeg')).rejects.toMatchObject({ statusCode: 502 });
  expect(timeoutSpy).toHaveBeenCalledWith(Number(process.env.GEMINI_TIMEOUT_MS));
  expect(fetchStub).toHaveBeenCalledTimes(1);
});
