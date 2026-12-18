// Works out the real type of an uploaded file from its first bytes ("magic
// numbers"). The file name and the type the browser claims can both be faked,
// so neither is trusted. Pure function: it only reads the buffer.

const SIGNATURES = [
  { type: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { type: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  // "%PDF-"
  { type: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
];

function startsWith(buffer, bytes) {
  if (buffer.length < bytes.length) return false;
  return bytes.every((byte, index) => buffer[index] === byte);
}

// Returns "image/jpeg", "image/png", "application/pdf", or null for anything else.
function detectFileType(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;
  const match = SIGNATURES.find((signature) => startsWith(buffer, signature.bytes));
  return match ? match.type : null;
}

module.exports = { detectFileType };
