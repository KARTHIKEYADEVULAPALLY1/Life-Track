// The real Gemini SDK is replaced by a fake: these tests never reach Google.
jest.mock('@google/genai', () => {
  const generateContent = jest.fn();
  return {
    GoogleGenAI: jest.fn(() => ({ models: { generateContent } })),
    generateContent,
  };
});

const genai = require('@google/genai');
const { readPrescription } = require('../../src/services/geminiClient');

const FILE = Buffer.from('%PDF-1.7 sample');

afterEach(() => {
  jest.clearAllMocks();
  jest.useRealTimers();
});

test('sends the file bytes with a fixed instruction and asks for JSON', async () => {
  genai.generateContent.mockResolvedValue({ text: '{"medicines":[]}' });

  const text = await readPrescription(FILE, 'application/pdf');

  expect(text).toBe('{"medicines":[]}');
  expect(genai.GoogleGenAI).toHaveBeenCalledWith({ apiKey: process.env.GEMINI_API_KEY });
  const request = genai.generateContent.mock.calls[0][0];
  expect(request.model).toBe(process.env.GEMINI_MODEL);
  const [filePart, textPart] = request.contents[0].parts;
  expect(filePart.inlineData).toEqual({
    mimeType: 'application/pdf',
    data: FILE.toString('base64'),
  });
  expect(typeof textPart.text).toBe('string');
  expect(request.config.responseMimeType).toBe('application/json');
  expect(request.config.responseJsonSchema.required).toEqual(['medicines']);
});

test('an error from Gemini becomes 502 "Try again later." and is tried only once', async () => {
  genai.generateContent.mockRejectedValue(new Error('quota exceeded'));

  await expect(readPrescription(FILE, 'image/png')).rejects.toMatchObject({
    statusCode: 502,
    message: 'Try again later.',
  });
  expect(genai.generateContent).toHaveBeenCalledTimes(1);
});

test('no answer within GEMINI_TIMEOUT_MS becomes 502 and the request is aborted', async () => {
  jest.useFakeTimers();
  genai.generateContent.mockReturnValue(new Promise(() => {}));

  const result = readPrescription(FILE, 'image/jpeg');
  const assertion = expect(result).rejects.toMatchObject({ statusCode: 502 });
  jest.advanceTimersByTime(Number(process.env.GEMINI_TIMEOUT_MS));
  await assertion;

  const { abortSignal } = genai.generateContent.mock.calls[0][0].config;
  expect(abortSignal.aborted).toBe(true);
  expect(genai.generateContent).toHaveBeenCalledTimes(1);
});
