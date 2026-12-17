// API answers are live, personal data. They must always be sent in full and
// never be kept or reused by the browser or anything in between.
function noStore(req, res, next) {
  // "If-None-Match" and "If-Modified-Since" are how a browser asks "has this
  // changed since my copy?". Express answers such a request with "304 Not Modified"
  // and an empty body. Removing them makes Express always send the real answer.
  delete req.headers['if-none-match'];
  delete req.headers['if-modified-since'];

  res.set('Cache-Control', 'no-store');
  next();
}

module.exports = noStore;
