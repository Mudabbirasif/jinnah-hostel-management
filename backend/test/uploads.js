const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { detectContentType, describeFile, storedUploadPath } = require('../services/bookingUploads');

assert.strictEqual(detectContentType(Buffer.from([0xff, 0xd8, 0xff, 0x00])), 'image/jpeg');
assert.strictEqual(detectContentType(Buffer.from('89504e470d0a1a0a', 'hex')), 'image/png');
assert.strictEqual(detectContentType(Buffer.from('RIFF0000WEBP', 'ascii')), 'image/webp');
assert.strictEqual(detectContentType(Buffer.from('%PDF-1.7', 'ascii')), 'application/pdf');
assert.strictEqual(detectContentType(Buffer.from('not an upload')), null);
assert.strictEqual(storedUploadPath('../outside'), null);

async function run() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'jinnah-upload-test-'));
  const filePath = path.join(directory, 'example.upload');
  try {
    const pdf = Buffer.from('%PDF-1.7 test', 'ascii');
    fs.writeFileSync(filePath, pdf);
    const file = {
      path: filePath,
      filename: '0123456789abcdef0123456789abcdef.upload',
      originalname: 'CNIC front.pdf',
      size: pdf.length
    };
    await assert.rejects(() => describeFile(file, 'profile'), /Profile photo must be/);
    const attachment = await describeFile(file, 'attachment');
    assert.strictEqual(attachment.contentType, 'application/pdf');
    assert.strictEqual(attachment.originalName, 'CNIC front.pdf');
    console.log('PASS booking upload signatures and file-role validation');
  } finally {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    fs.rmdirSync(directory);
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
