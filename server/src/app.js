const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');

const requestLog = require('./middleware/requestLog');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const routes = require('./routes');

// Builds the Express app without starting it or touching the database,
// so tests can import it and call it directly.
const app = express();

// The order matters: each request passes through these from top to bottom.
app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(requestLog);
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
