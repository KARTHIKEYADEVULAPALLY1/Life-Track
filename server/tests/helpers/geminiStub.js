// Replaces the Gemini call in endpoint tests, so they never reach Google.
// Each helper makes the next readPrescription call behave one way.

const geminiClient = require('../../src/services/geminiClient');
const AppError = require('../../src/utils/AppError');

function stubGemini() {
  return jest.spyOn(geminiClient, 'readPrescription');
}

// Gemini answers with this object, as JSON text.
function answerWith(stub, answer) {
  stub.mockResolvedValue(JSON.stringify(answer));
}

// Gemini answers with raw text (for example text that is not JSON).
function answerWithText(stub, text) {
  stub.mockResolvedValue(text);
}

// The call fails the way geminiClient reports an error or a timeout.
function failWithServiceDown(stub) {
  stub.mockRejectedValue(new AppError(502, geminiClient.SERVICE_DOWN_MESSAGE));
}

module.exports = { stubGemini, answerWith, answerWithText, failWithServiceDown };
