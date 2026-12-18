const multer = require('multer');

const BYTES_PER_MB = 1024 * 1024;

// Accepts one file in the form field "file" and keeps it in memory only
// (req.file.buffer). Nothing is written to disk and nothing here logs it.
// Multer's own errors (too large, too many files, wrong field) go to the
// central error handler, which turns them into 413 or 400.
const uploadOneFile = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: Number(process.env.MAX_UPLOAD_MB) * BYTES_PER_MB,
    files: 1,
  },
}).single('file');

module.exports = { uploadOneFile };
