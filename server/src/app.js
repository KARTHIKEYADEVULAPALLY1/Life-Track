const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');

const requestLog = require('./middleware/requestLog');
const noStore = require('./middleware/noStore');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const routes = require('./routes');

// Builds the Express app without starting it or touching the database,
// so tests can import it and call it directly.
const app = express();

// Express normally adds an ETag to every response and answers "304 Not Modified"
// with an empty body when the browser already has that version. API responses must
// always be sent in full, so ETags are switched off.
app.set('etag', false);

// In production the app sits behind the host's one proxy. Trusting that one hop
// lets Express see the real client IP, which the login rate limit counts by.
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// The order matters: each request passes through these from top to bottom.
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(requestLog);
app.use('/api', noStore, routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
