const express = require('express');
const request = require('supertest');

const app = require('../../src/app');
const errorHandler = require('../../src/middleware/errorHandler');

describe('error handler', () => {
  test('a JSON body over 100 kB returns 413 in the standard shape', async () => {
    const tooLargeBody = { text: 'a'.repeat(101 * 1024) };

    const response = await request(app).post('/api/health').send(tooLargeBody);

    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      success: false,
      data: null,
      message: 'That is too large to upload',
    });
  });

  test('an unexpected error returns a generic 500 and does not leak its message', async () => {
    // A tiny app with one route that fails, using the real error handler.
    const failingApp = express();
    failingApp.get('/fail', () => {
      throw new Error('internal detail that must stay on the server');
    });
    failingApp.use(errorHandler);

    // The handler logs unexpected errors; keep that out of the test output.
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(failingApp).get('/fail');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      data: null,
      message: 'Something went wrong. Please try again.',
    });
    expect(JSON.stringify(response.body)).not.toContain('internal detail');
    expect(consoleError).toHaveBeenCalledTimes(1);

    consoleError.mockRestore();
  });
});
