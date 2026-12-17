const request = require('supertest');
const app = require('../../src/app');

describe('GET /api/health', () => {
  test('returns 200 and the standard response shape', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: { status: 'ok' },
      message: 'OK',
    });
  });
});

describe('a request body that is not valid JSON', () => {
  test('returns 400 in the standard response shape', async () => {
    const response = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{ not json');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      data: null,
      message: 'The request could not be read',
    });
  });
});

describe('an unknown /api route', () => {
  test('returns 404 in the standard response shape', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      data: null,
      message: 'Not found',
    });
  });
});
