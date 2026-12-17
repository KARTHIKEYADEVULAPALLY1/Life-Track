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

describe('caching of /api responses', () => {
  test('GET /api/health is never answered with 304, even with If-None-Match', async () => {
    // "*" means "I already have some version of this". Before the fix Express
    // answered 304 with an empty body, which the client could not read.
    const response = await request(app).get('/api/health').set('If-None-Match', '*');

    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers.etag).toBeUndefined();
    expect(response.body).toEqual({
      success: true,
      data: { status: 'ok' },
      message: 'OK',
    });
  });

  test('the ETag the server used to send no longer produces a 304', async () => {
    const oldEtag = 'W/"36-JTeWhYJaqQjIqewb3N6QuSd6+WI"';

    const response = await request(app).get('/api/health').set('If-None-Match', oldEtag);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test('an unknown /api route also carries Cache-Control: no-store', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.headers['cache-control']).toBe('no-store');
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
