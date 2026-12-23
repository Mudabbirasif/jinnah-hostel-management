const fs = require('fs');
const path = require('path');

const apiBaseUrl = process.env.API_BASE_URL;
if (!apiBaseUrl) {
  throw new Error('Set API_BASE_URL to the deployed backend URL ending in /api.');
}

let parsedApiUrl;
try {
  parsedApiUrl = new URL(apiBaseUrl);
} catch {
  throw new Error('API_BASE_URL must be an absolute HTTPS URL ending in /api.');
}

if (
  parsedApiUrl.protocol !== 'https:' ||
  parsedApiUrl.pathname.replace(/\/+$/, '') !== '/api' ||
  parsedApiUrl.search ||
  parsedApiUrl.hash ||
  parsedApiUrl.username ||
  parsedApiUrl.password
) {
  throw new Error('API_BASE_URL must be an HTTPS URL ending in /api, without credentials or query parameters.');
}

const root = __dirname;
const output = path.join(root, 'dist');
const publicFiles = [
  'admin.js',
  'app.js',
  'auth.js',
  'booking.js',
  'complaints.js',
  'config.js',
  'data.js',
  'facility-details.css',
  'facility-details.html',
  'facility-details.js',
  'index.html',
  'map.js',
  'rooms.js',
  'style.css',
  'whatsapp.js',
  'images'
];

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
for (const file of publicFiles) {
  fs.cpSync(path.join(root, file), path.join(output, file), { recursive: true });
}
fs.writeFileSync(
  path.join(output, 'config.js'),
  `window.JINNAH_API_BASE = ${JSON.stringify(apiBaseUrl.replace(/\/+$/, ''))};\n`
);
