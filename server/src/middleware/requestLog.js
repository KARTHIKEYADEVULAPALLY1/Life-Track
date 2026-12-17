// Logs one line per request: method, path, status and duration.
// It never logs the query string, body, cookies or headers.
function requestLog(req, res, next) {
  if (process.env.NODE_ENV === 'test') {
    return next();
  }

  const startedAt = Date.now();

  res.on('finish', () => {
    const path = req.originalUrl.split('?')[0];
    const durationMs = Date.now() - startedAt;
    console.log(`${req.method} ${path} ${res.statusCode} ${durationMs}ms`);
  });

  return next();
}

module.exports = requestLog;
