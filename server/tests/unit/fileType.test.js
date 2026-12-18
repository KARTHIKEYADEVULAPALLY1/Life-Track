const { detectFileType } = require('../../src/utils/fileType');

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const PDF = Buffer.from('%PDF-1.7\n...');

test('recognises JPG, PNG and PDF from the first bytes', () => {
  expect(detectFileType(JPG)).toBe('image/jpeg');
  expect(detectFileType(PNG)).toBe('image/png');
  expect(detectFileType(PDF)).toBe('application/pdf');
});

test('anything else is null', () => {
  expect(detectFileType(Buffer.from('hello, this is text'))).toBeNull();
  expect(detectFileType(Buffer.from('GIF89a'))).toBeNull();
  expect(detectFileType(Buffer.from('<svg></svg>'))).toBeNull();
});

test('a file that only starts like a signature is not accepted', () => {
  expect(detectFileType(Buffer.from([0xff, 0xd8]))).toBeNull();
  expect(detectFileType(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
  expect(detectFileType(Buffer.from('%PDF'))).toBeNull();
});

test('an empty buffer or a non-buffer is null', () => {
  expect(detectFileType(Buffer.alloc(0))).toBeNull();
  expect(detectFileType(undefined)).toBeNull();
  expect(detectFileType('%PDF-1.7')).toBeNull();
});
