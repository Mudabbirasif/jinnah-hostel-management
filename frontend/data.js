/* Shared helpers: DOM shortcuts, safe HTML escaping and an inline SVG icon set. */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FL = ['Ground', '1st', '2nd'], BED = ['A', 'B', 'C'], TOKEN_KEY = 'hostel_token';
const API_BASE = window.JINNAH_API_BASE || '/api';

/* Inline SVG paths (24x24, stroke-based) used across the site and in JS-rendered cards. */
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  search: '<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.3-4.3"/>',
  arrowRight: '<path d="M4 12h16"/><path d="m13 5 7 7-7 7"/>',
  arrowLeft: '<path d="M20 12H4"/><path d="m11 5-7 7 7 7"/>',
  arrowUpRight: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
  check: '<path d="m20 6-11 11-5-5"/>',
  checkCircle: '<circle cx="12" cy="12" r="9.5"/><path d="m8 12.5 2.7 2.7L16 9.5"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  bed: '<path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M12 4v6"/><path d="M2 18h20"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
  camera: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-4v12l-6-4"/>',
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h1a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  dumbbell: '<path d="M3 9v6"/><path d="M6.5 6.5v11"/><path d="M17.5 6.5v11"/><path d="M21 9v6"/><path d="M6.5 12h11"/>',
  cricket: '<path d="M3.5 20.5 13 11l-4-4L4.5 15.5a3.5 3.5 0 0 0 3.5 3.5Z"/><path d="m14 10 5-5"/><circle cx="19.5" cy="4.5" r="1.6"/>',
  wifi: '<path d="M5 12.5a10 10 0 0 1 14 0"/><path d="M1.5 9a15 15 0 0 1 21 0"/><path d="M8.5 16a5.5 5.5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/>',
  zap: '<path d="M13 2 3 14h8l-1 8 10-12h-8l1-8Z"/>',
  droplet: '<path d="M12 2.7 17.7 8.4a8 8 0 1 1-11.4 0L12 2.7Z"/>',
  sparkles: '<path d="m12 3 1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4L12 3Z"/><path d="M19 16v4"/><path d="M17 18h4"/>',
  star: '<path fill="currentColor" stroke="none" d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3 1.1-6.5L2.6 9.3l6.5-.9L12 2.5Z"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5.2l3.5 2"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20"/><path d="M6 15h4"/>',
  phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18h2"/>',
  mail: '<rect x="2" y="4.5" width="20" height="15" rx="2.5"/><path d="m3 7 9 6 9-6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  bell: '<path d="M18 8.5a6 6 0 0 0-12 0c0 7-3 8.5-3 8.5h18s-3-1.5-3-8.5Z"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  bus: '<rect x="3" y="4" width="18" height="14" rx="3"/><path d="M3 11h18"/><path d="M7 18v2M17 18v2"/><circle cx="7.5" cy="15" r="1.2" fill="currentColor"/><circle cx="16.5" cy="15" r="1.2" fill="currentColor"/>',
  train: '<rect x="5" y="2.5" width="14" height="15" rx="3"/><path d="M5 11h14"/><path d="m8 21 2-3.5M16 21l-2-3.5"/><circle cx="9" cy="14.2" r="1" fill="currentColor"/><circle cx="15" cy="14.2" r="1" fill="currentColor"/>',
  graduation: '<path d="M22 9.5 12 5 2 9.5l10 4.5 10-4.5Z"/><path d="M6 11.5v4.8c3.2 2.8 8.8 2.8 12 0v-4.8"/><path d="M22 9.5v5"/>',
  coffee: '<path d="M17 8h1.5a3.5 3.5 0 0 1 0 7H17"/><path d="M3 8h14v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8Z"/><path d="M7 2v2.5M11 2v2.5M15 2v2.5"/>',
  cross: '<path d="M9.5 3h5v6.5H21v5h-6.5V21h-5v-6.5H3v-5h6.5V3Z"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3"/><path d="m16 7 3 3"/><path d="m13 10 2 2"/>',
  lock: '<rect x="4" y="10.5" width="16" height="11" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  chat: '<path d="M21 14.5a2 2 0 0 1-2 2H7.5L3 21V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9.5Z"/>',
  whatsapp: '<path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8.8 8.5c.4-.2.7 0 .9.4l.6 1.3c.1.3 0 .6-.2.8l-.5.5c.6 1.2 1.5 2 2.7 2.6l.5-.5c.2-.2.5-.3.8-.2l1.3.6c.4.2.6.5.4.9-.5 1-1.6 1.2-2.6 1-3-.7-5.5-3.2-6.2-6.2-.2-1 .1-2 1.3-2.4Z" fill="currentColor" stroke="none"/>',
  info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".8" fill="currentColor" stroke="none"/>',
  alert: '<path d="M10.3 3.8 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.8a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4.5"/><circle cx="12" cy="16.7" r=".8" fill="currentColor" stroke="none"/>',
  navigation: '<path d="M3 11l19-9-9 19-2.5-7.5L3 11Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  sunrise: '<path d="M12 3v4M5.6 10.6 4.2 9.2M18.4 10.6l1.4-1.4M2 18h20M5 18a7 7 0 0 1 14 0"/><path d="m8 6 4-4 4 4"/>',
  sunset: '<path d="M12 8V3M5.6 10.6 4.2 9.2M18.4 10.6l1.4-1.4M2 18h20M5 18a7 7 0 0 1 14 0"/><path d="m8 5 4 4 4-4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  file: '<path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8L14 2.5Z"/><path d="M14 2.5V8h5.5"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-4.5-4.5L6 21"/>'
};

function icon(name, cls = '') {
  const paths = ICONS[name] || ICONS.info;
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

async function api(path, options = {}) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = { ...(!isFormData && options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) };
  const token = localStorage.getItem(TOKEN_KEY); if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({ error: 'Invalid response from server' }));
  if (!response.ok) { const error = new Error(body.error || `Request failed (${response.status})`); error.status = response.status; throw error }
  return body.data;
}
async function openBookingUpload(bookingRef, file) {
  const previewWindow = file.kind === 'profile' ? window.open('about:blank', '_blank') : null;
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const response = await fetch(`${API_BASE}/bookings/${encodeURIComponent(bookingRef)}/uploads/${encodeURIComponent(file.fileId)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({ error: 'Could not load this file' }));
      throw new Error(body.error || `Request failed (${response.status})`);
    }
    const url = URL.createObjectURL(await response.blob());
    if (previewWindow) {
      previewWindow.opener = null;
      previewWindow.location.href = url;
    } else {
      const link = document.createElement('a');
      link.href = url;
      link.download = file.originalName || 'booking-attachment';
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    if (previewWindow && !previewWindow.closed) previewWindow.close();
    throw error;
  }
}
function bookingUploadButton(bookingRef, file, label) {
  return `<button class="btn ghost sm booking-upload-btn" type="button" data-booking-upload="${esc(bookingRef)}" data-upload-id="${esc(file.fileId)}" data-upload-kind="${esc(file.kind)}" data-upload-name="${esc(file.originalName)}">${esc(label)}</button>`;
}
let S = { rooms: [] };
const free = r => r.beds.map((b, i) => !b || b.status === 'available' ? i : -1).filter(i => i >= 0);
function toast(t) { const d = document.createElement('div'); d.className = 'tst'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 3200) }
const show = s => $(s).classList.add('on'), hide = s => $(s).classList.remove('on');
document.addEventListener('click', async e => {
  const button = e.target.closest('[data-booking-upload]');
  if (!button) return;
  button.disabled = true;
  try {
    await openBookingUpload(button.dataset.bookingUpload, {
      fileId: button.dataset.uploadId,
      kind: button.dataset.uploadKind,
      originalName: button.dataset.uploadName
    });
  } catch (error) {
    toast(error.message);
  } finally {
    button.disabled = false;
  }
});
async function loadRooms() {
  const rooms = await api('/rooms');
  S.rooms = rooms.map(room => ({ label: room.label, f: room.floor, beds: room.beds.map(bed => bed.status === 'available' ? null : { status: bed.status, name: bed.status === 'maintenance' ? 'Maintenance' : 'Booked' }) }));
  return S.rooms;
}
$$('.ov').forEach(o => o.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (e.target === o || (x && o.contains(x))) o.classList.remove('on') }));
addEventListener('keydown', e => { if (e.key === 'Escape') $$('.ov').forEach(o => o.classList.remove('on')) });
