/* Rooms: stats cards, room grid, filters, search banner and room-detail modal. */
const F = { q: '', fl: 'all', av: false, min: 1 };
const ROOM_PHOTOS = ['images/rooms/shared-bedroom.jpg', 'images/rooms/hostel-interior.jpg', 'images/rooms/bedroom.jpg'];
function roomPhotoIndex(r) { return ([...r.label].reduce((sum, char) => sum + char.charCodeAt(0), 0) + r.f) % ROOM_PHOTOS.length; }

/* ---------- Stats ---------- */
function renderStats() {
  const totalBeds = S.rooms.length * 3;
  const availableSeats = S.rooms.reduce((total, room) => total + free(room).length, 0);
  const roomsFull = S.rooms.filter(r => !free(r).length).length;
  const rows = [
    ['bed', S.rooms.length, 'Rooms', '3 beds each'],
    ['checkCircle', availableSeats, 'Seats available', 'updated live'],
    ['users', roomsFull, 'Rooms full', 'of ' + S.rooms.length + ' rooms'],
    ['card', 'PKR 5,000', 'Monthly rent', 'per seat / month']
  ];
  $('#st').innerHTML = rows.map(([ico, v, l, note], i) => `<div class="stat" style="animation-delay:${i * 70}ms"><span class="stat-ico">${icon(ico)}</span><div><b>${v}</b><span>${l} · ${note}</span></div></div>`).join('');
}

/* ---------- Room card ---------- */
function card(r, i) {
  const e = free(r), n = e.length, c = n === 3 ? 'g' : n ? 'a' : 'r', roomLabel = esc(r.label), photo = ROOM_PHOTOS[roomPhotoIndex(r)];
  const badgeIco = n === 3 ? 'checkCircle' : n ? 'clock' : 'alert';
  const badgeText = n === 3 ? 'All 3 beds available' : n ? `${n} of 3 beds available` : 'Fully booked';
  const availText = n === 3 ? '3 beds left' : n ? `${n} ${n === 1 ? 'bed' : 'beds'} left` : 'Fully booked';
  const bedButtons = r.beds.map((b, j) => {
    const state = b ? (b.status === 'maintenance' ? 'Maintenance' : 'Booked') : 'Available';
    const aria = b ? `Bed ${BED[j]}: ${b.status === 'maintenance' ? 'Under maintenance, unavailable' : 'Booked, unavailable'}` : `Bed ${BED[j]}: available to book`;
    return `<button class="bed ${b ? 'x' : 'o'}" type="button" ${b ? 'disabled' : `data-r="${roomLabel}" data-b="${j}"`} aria-label="${aria}" title="Bed ${BED[j]}: ${state}"><span class="bed-ico">${icon(b ? (b.status === 'maintenance' ? 'alert' : 'lock') : 'plus')}</span><b>Bed ${BED[j]}</b><small>${b ? state : 'Available · Select'}</small></button>`;
  }).join('');
  return `<article class="room ${c}" data-room="${roomLabel}" style="--i:${i % 14}">
    <div class="room-list-photo">
      <img src="${photo}" alt="Room interior preview for Room ${roomLabel}" loading="lazy">
      <span class="room-avail ${c}">${availText}</span>
      <span class="room-photo-label">Room preview</span>
      <span class="room-photo-zoom">${icon('image')}</span>
      <button class="room-photo-trigger" type="button" data-room-details="${roomLabel}" aria-label="View photos and details for Room ${roomLabel}"></button>
    </div>
    <div class="room-list-main">
      <div class="room-list-heading">
        <div><small>Shared room · ${FL[r.f]} floor</small><button class="room-title" type="button" data-room-details="${roomLabel}">Room ${roomLabel}</button></div>
        <span class="room-list-capacity">${icon('users')} Sleeps 3</span>
      </div>
      <p class="room-list-description">Three-bed shared room with live bed status. Pick an available bed to reserve your seat.</p>
      <div class="beds">${bedButtons}</div>
      <div class="room-list-foot">
        <div class="badge ${c}">${icon(badgeIco)} ${badgeText}</div>
        <div class="room-list-price">
          <div><small>Monthly rent</small><strong>PKR 5,000</strong><span>per seat / month</span></div>
          <button class="btn" type="button" data-book="${roomLabel}" ${n ? '' : 'disabled'}>${n ? 'Choose a bed' : 'Room full'}</button>
        </div>
      </div>
    </div>
  </article>`;
}

/* ---------- Room details modal ---------- */
function openRoomDetails(label) {
  const r = S.rooms.find(room => room.label === label); if (!r) return;
  const available = free(r), photo = ROOM_PHOTOS[roomPhotoIndex(r)];
  const state = available.length ? `${available.length} ${available.length === 1 ? 'bed' : 'beds'} available` : 'Fully booked';
  const bedButtons = r.beds.map((bed, index) => `<button type="button" class="room-detail-bed ${bed ? 'unavailable' : ''}" ${bed ? 'disabled' : `data-detail-bed="${index}"`}><b>Bed ${BED[index]}</b><small>${bed ? (bed.status === 'maintenance' ? 'Unavailable · Maintenance' : 'Unavailable · Booked') : 'Available · Select bed'}</small>${bed ? '' : `<span class="rdb-arrow">${icon('arrowRight')}</span>`}</button>`).join('');
  $('#roomDetailContent').innerHTML = `<div class="room-detail-layout">
    <div class="room-detail-image"><img src="${photo}" alt="Room interior preview for Room ${esc(r.label)}"><span>Jinnah Hostel · ${FL[r.f]} floor</span></div>
    <div class="room-detail-copy">
      <span class="room-detail-kicker">Shared student room</span>
      <h2>Room ${esc(r.label)}</h2>
      <p class="room-detail-location">${icon('pin')} ${FL[r.f]} floor · Sahiwal, Pakistan</p>
      <p class="room-detail-description">A shared three-bed room for hostel residents. Check live bed status below and choose an available bed to start your booking. Each seat is PKR 5,000 per month.</p>
      <div class="room-detail-facts"><span>${icon('users')} Sleeps 3</span><span>${icon(available.length ? 'checkCircle' : 'alert')} ${state}</span><span>${icon('shield')} CCTV &amp; guard</span></div>
      <h3>Choose an available bed</h3>
      <div class="room-detail-beds">${bedButtons}</div>
      <div class="room-detail-price"><span>Monthly rent per seat</span><b>PKR 5,000 <small>/ month</small></b></div>
    </div>
  </div>`;
  $('#roomDetails').dataset.room = label; $('#roomDetails').classList.add('on');
}

/* ---------- Grid + search ---------- */
function renderGrid() {
  let h = '';
  FL.forEach((fn, f) => {
    if (F.fl !== 'all' && +F.fl !== f) return;
    const rs = S.rooms.filter(r => r.f === f && r.label.toLowerCase().includes(F.q) && (!F.av || free(r).length) && free(r).length >= (F.min > 1 ? F.min : 0));
    if (rs.length) h += `<h3 class="fh">${fn} Floor<small>${rs.length} ${rs.length === 1 ? 'room' : 'rooms'}</small></h3><div class="grid">${rs.map(card).join('')}</div>`;
  });
  $('#rooms').innerHTML = h || `<p class="empty">No rooms match your filters. Try clearing the search or choosing another floor.</p>`;
  renderSR();
  const available = S.rooms.reduce((total, room) => total + free(room).length, 0), summary = $('#roomSummaryAvailable');
  if (summary) summary.textContent = `${available} ${available === 1 ? 'bed' : 'beds'}`;
}
function renderSR() {
  const el = $('#sr');
  if (!F.q) {
    el.innerHTML = F.min > 1 ? `<div class="sr"><span class="sr-msg">${icon('users')} Showing rooms with ${F.min}+ free seats</span><button class="btn ghost sm" type="button" data-clr>Clear filter</button></div>` : '';
    return;
  }
  const m = S.rooms.find(r => r.label.toLowerCase() === F.q);
  if (m) {
    const e = free(m);
    el.innerHTML = e.length
      ? `<div class="sr g"><span class="sr-msg">${icon('checkCircle')} Room ${m.label}: <b>${e.length} seat${e.length > 1 ? 's' : ''} available</b> (Bed ${e.map(j => BED[j]).join(', ')}) · PKR 5,000 / seat</span><button class="btn sm" type="button" data-book="${m.label}">Book now</button></div>`
      : `<div class="sr r"><span class="sr-msg">${icon('alert')} Room ${m.label} is <b>full</b>. Please try another room.</span></div>`;
    return;
  }
  const n = S.rooms.filter(r => r.label.toLowerCase().includes(F.q)).length;
  el.innerHTML = n
    ? `<div class="sr"><span class="sr-msg">${icon('search')} ${n} room${n === 1 ? '' : 's'} match “${esc(F.q)}”. Type the full room number to see its seats.</span></div>`
    : `<div class="sr r"><span class="sr-msg">${icon('alert')} No such room. Rooms are G01–G20, 101–120 and 201–220.</span></div>`;
}
$('#sr').onclick = e => { const b = e.target.closest('[data-book]'); if (b) openBook(b.dataset.book); if (e.target.closest('[data-clr]')) { F.min = 1; renderGrid(); } };
const refresh = () => { renderStats(); renderGrid(); if ($('#ad').classList.contains('on')) renderAdmin(); };
$('#q').oninput = e => { F.q = e.target.value.trim().toLowerCase(); renderGrid(); };
$$('[data-av]').forEach(b => b.onclick = () => { F.av = b.dataset.av === '1'; F.min = 1; $$('[data-av]').forEach(x => x.classList.toggle('on', x === b)); renderGrid(); });
$$('[data-f]').forEach(b => b.onclick = () => { F.fl = b.dataset.f; $$('[data-f]').forEach(x => x.classList.toggle('on', x === b)); renderGrid(); });
$('#rooms').onclick = e => {
  const book = e.target.closest('[data-book],.bed.o');
  if (book) { if (book.disabled) return; book.dataset.book ? openBook(book.dataset.book) : openBook(book.dataset.r, +book.dataset.b); return; }
  const details = e.target.closest('[data-room-details]'); if (details) { openRoomDetails(details.dataset.roomDetails); return; }
  const room = e.target.closest('.room[data-room]'); if (room && !e.target.closest('button,a,input,select')) openRoomDetails(room.dataset.room);
};
$('#roomDetails').onclick = e => {
  const bed = e.target.closest('[data-detail-bed]'); if (!bed || bed.disabled) return;
  const room = $('#roomDetails').dataset.room, index = Number(bed.dataset.detailBed);
  $('#roomDetails').classList.remove('on'); openBook(room, index);
};
