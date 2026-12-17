const hideCredentials = require('../../src/utils/hideCredentials');

describe('hideCredentials', () => {
  test('removes the user and password from a connection string', () => {
    const message = 'Invalid connection string "mongodb+srv://asha:not-a-real-pw@host.example/db"';

    expect(hideCredentials(message)).toBe(
      'Invalid connection string "mongodb+srv://<hidden>@host.example/db"',
    );
  });

  test('leaves a text without credentials unchanged', () => {
    expect(hideCredentials('connect ECONNREFUSED 127.0.0.1:27017')).toBe(
      'connect ECONNREFUSED 127.0.0.1:27017',
    );
    expect(hideCredentials('mongodb://localhost:27017/lifetrack')).toBe(
      'mongodb://localhost:27017/lifetrack',
    );
  });
});
