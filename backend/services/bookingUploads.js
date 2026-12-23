const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const UPLOAD_DIRECTORY = process.env.VERCEL
  ? '/tmp/uploads'
  : path.join(__dirname, '..', 'uploads');
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const PROFILE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ATTACHMENT_TYPES = new Set([...PROFILE_TYPES, 'application/pdf']);

fs.mkdirSync(UPLOAD_DIRECTORY, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIRECTORY,
    filename: (_req, _file, callback) => callback(null, `${crypto.randomBytes(16).toString('hex')}.upload`)
  }),
  limits: { fileSize: MAX_FILE_SIZE, files: 4, fields: 8, parts: 12, fieldSize: 16 * 1024 }
});

function parseBookingUploads(req, res, next) {
  upload.fields([{ name: 'profilePhoto', maxCount: 1 }, { name: 'attachments', maxCount: 3 }])(req, res, error => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      error.status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      if (error.code === 'LIMIT_FILE_SIZE') error.message = 'Each uploaded file must be 5 MB or smaller';
    }
    next(error);
  });
}

function requestFiles(files = {}) {
  return [...(files.profilePhoto || []), ...(files.attachments || [])];
}

function detectContentType(header) {
  if (header.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (header.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (header.toString('ascii', 0, 4) === 'RIFF' && header.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (header.indexOf(Buffer.from('%PDF-', 'ascii')) !== -1) return 'application/pdf';
  return null;
}

function displayName(originalName) {
  return String(originalName || 'upload')
    .replace(/^.*[\\/]/, '')
    .replace(/[\u0000-\u001f\u007f"]/g, '_')
    .slice(0, 120) || 'upload';
}

async function describeFile(file, kind) {
  const handle = await fs.promises.open(file.path, 'r');
  let header;
  try {
    header = Buffer.alloc(1024);
    const result = await handle.read(header, 0, header.length, 0);
    header = header.subarray(0, result.bytesRead);
  } finally {
    await handle.close();
  }

  const contentType = detectContentType(header);
  const allowedTypes = kind === 'profile' ? PROFILE_TYPES : ATTACHMENT_TYPES;
  if (!contentType || !allowedTypes.has(contentType))
    throw Object.assign(new Error(kind === 'profile'
      ? 'Profile photo must be a JPG, PNG, or WebP image'
      : 'Attachments must be JPG, PNG, WebP, or PDF files'), { status: 400 });

  return {
    fileId: file.filename.slice(0, -'.upload'.length),
    kind,
    originalName: displayName(file.originalname),
    contentType,
    size: file.size
  };
}

async function describeBookingFiles(files = {}) {
  const profile = files.profilePhoto && files.profilePhoto[0];
  const attachments = files.attachments || [];
  return {
    profilePhoto: profile ? await describeFile(profile, 'profile') : undefined,
    attachments: await Promise.all(attachments.map(file => describeFile(file, 'attachment')))
  };
}

async function deleteUploadedFiles(files) {
  const errors = [];
  await Promise.all(files.map(async file => {
    try {
      await fs.promises.unlink(file.path);
    } catch (error) {
      if (error.code !== 'ENOENT') errors.push(error);
    }
  }));
  if (errors.length) throw errors[0];
}

function storedUploadPath(fileId) {
  if (!/^[a-f0-9]{32}$/.test(fileId)) return null;
  return path.join(UPLOAD_DIRECTORY, `${fileId}.upload`);
}

module.exports = {
  parseBookingUploads,
  requestFiles,
  describeBookingFiles,
  deleteUploadedFiles,
  storedUploadPath,
  detectContentType,
  describeFile
};
