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

// The order matters: each request passes through these from top to bottom.
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(requestLog);
app.use('/api', noStore, routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
