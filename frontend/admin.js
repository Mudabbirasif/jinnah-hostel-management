/* Admin dashboard: summary, room allocation, complaints, bookings, invoices/payments and announcements. */
let tab = 'r';
let issuedCredential = null;
function openAdminLogin() {
  if (ME && ME.role === 'admin') { showAdminPanel(); return; }
  show('#lg'); setTimeout(() => $('#ap').focus(), 50);
}
window.addEventListener('hashchange', () => { if (location.hash === '#staff') openAdminLogin(); });
if (location.hash === '#staff') openAdminLogin();

$('#lf').onsubmit = async e => {
  e.preventDefault();
  try {
    const result = await api('/auth/login', { method: 'POST', body: JSON.stringify({ phone: $('#ap').value.trim(), password: $('#pw').value }) });
    if (result.user.role !== 'admin') return toast('This account does not have administrator access');
    enter(result.user, result.token); e.target.reset(); hide('#lg'); await loadRooms(); showAdminPanel(); await renderAdmin(); refresh();
  } catch (error) { toast(error.message); }
};
$('#adx').onclick = signOut;
$$('[data-t]').forEach(b => b.onclick = async () => { tab = b.dataset.t; $$('[data-t]').forEach(x => x.classList.toggle('on', x === b)); await renderAdmin(); });
$('#aq').oninput = () => renderAdmin();
function showAdminPanel() { if (ME && ME.role === 'admin') $('#ad').classList.add('on'); }

async function renderAdmin() {
  if (!ME || ME.role !== 'admin') return;
  try {
    const [summary, complaints, bookings, payments, hostel, students] = await Promise.all([
      api('/admin/summary'), api('/complaints'), api('/bookings'), api('/payments'), api('/hostel'),
      tab === 's' ? api('/admin/students') : Promise.resolve([])
    ]);
    const stats = [
      ['users', summary.occupancyPercent + '%', 'Occupancy'],
      ['bed', `${summary.occupiedBeds} / ${summary.totalBeds}`, 'Beds booked'],
      ['card', 'PKR ' + summary.paidThisMonth.toLocaleString(), 'Paid this month'],
      ['alert', summary.openComplaints, 'Open complaints']
    ];
    $('#as').innerHTML = stats.map(([ico, v, l]) => `<div class="stat"><span class="stat-ico">${icon(ico)}</span><div><b>${v}</b><span>${l}</span></div></div>`).join('');
    $('#aq').style.display = ['r', 's'].includes(tab) ? '' : 'none';
    $('#aq').placeholder = tab === 's' ? 'Filter by student name, phone or CNIC' : 'Filter by room no. (e.g. 105)';
    const q = $('#aq').value.trim().toLowerCase(), box = $('#ab');

    if (tab === 'r') {
      const rooms = S.rooms.filter(r => r.label.toLowerCase().includes(q));
      box.innerHTML = rooms.length
        ? `<div class="mini">${rooms.map(r => `<div class="mr"><div class="mr-head"><b>Room ${r.label}</b><span class="fl">${FL[r.f]}</span></div><div class="mr-beds">${r.beds.map((b, j) => `<button class="tb ${b ? 'k' : ''}" type="button" data-r="${r.label}" data-b="${j}" ${b && b.status === 'booked' ? 'disabled' : ''} title="${b && b.status === 'booked' ? 'Occupied' : b ? 'Maintenance — click to reopen' : 'Available — click to mark maintenance'}">${BED[j]}</button>`).join('')}</div></div>`).join('')}</div><p class="mr-legend" style="margin-top:12px">${icon('info')}<span>Free bed → marks maintenance · Maintenance bed → reopens · Booked beds are locked.</span></p>`
        : '<p class="empty">No rooms match this filter.</p>';
    } else if (tab === 'c') {
      box.innerHTML = complaints.length
        ? `<div class="tw"><table><thead><tr><th>Ticket</th><th>Category</th><th>Room</th><th>Student</th><th>Problem</th><th>Status</th></tr></thead><tbody>${complaints.map(c => `<tr><td><b>${esc(c.ticketId)}</b><br><small>${new Date(c.createdAt).toLocaleString()}</small></td><td>${esc(c.category)}</td><td>${esc(c.roomLabel)}</td><td>${esc(c.studentName)}<br><small>${esc(c.phone)}</small></td><td>${esc(c.description)}</td><td><select class="inp" data-s="${esc(c.ticketId)}" aria-label="Complaint status">${['Pending', 'In Progress', 'Resolved'].map(s => `<option ${s === c.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`
        : '<p class="empty">No complaints yet. Residents can submit one through the Report an issue form.</p>';
    } else if (tab === 'b') {
      box.innerHTML = bookings.length
        ? `<div class="tw"><table><thead><tr><th>Room</th><th>Bed</th><th>Name</th><th>CNIC / ID</th><th>Contact</th><th>University</th><th>Department</th><th>Semester</th><th>Profile photo</th><th>Attachments</th><th>Status / room control</th></tr></thead><tbody>${bookings.map(b => {
          const photo = b.student.profilePhoto
            ? bookingUploadButton(b.bookingRef, b.student.profilePhoto, 'View photo')
            : '—';
          const attachments = (b.attachments || []).map(file =>
            bookingUploadButton(b.bookingRef, file, file.originalName)
          ).join(' ') || '—';
          return `<tr><td><b>${esc(b.roomLabel)}</b></td><td>${esc(b.bed)}</td><td>${esc(b.student.name)}</td><td>${esc(b.student.cnicOrId)}</td><td>${esc(b.student.phone)}</td><td>${esc(b.student.university || '—')}</td><td>${esc(b.student.department || '—')}</td><td>${esc(b.student.semester || '—')}</td><td>${photo}</td><td>${attachments}</td><td>${['pending', 'confirmed', 'checked_in'].includes(b.status) ? `<select class="inp" data-booking-status="${esc(b.bookingRef)}" aria-label="Booking status for ${esc(b.student.name)}"><option value="${esc(b.status)}" selected disabled>${esc(b.status.replace('_', ' '))}</option>${['confirmed', 'checked_in', 'cancelled', 'completed'].filter(status => status !== b.status).map(status => `<option value="${status}">${status.replace('_', ' ')}</option>`).join('')}</select>` : `<span class="pill ${pillClass(b.status)}">${esc(String(b.status).replace('_', ' '))}</span>`}<br><small>${esc(b.bookingRef)}</small></td></tr>`;
        }).join('')}</tbody></table></div>`
        : '<p class="empty">No bookings yet.</p>';
    } else if (tab === 's') {
      const availableSeats = S.rooms.flatMap(room => room.beds
        .map((bed, index) => !bed ? { room: room.label, bed: BED[index] } : null)
        .filter(Boolean));
      const matchingStudents = students.filter(student => [
        student.name, student.phone, student.cnic, student.university
      ].some(value => String(value || '').toLowerCase().includes(q)));
      const credentialNotice = issuedCredential
        ? `<div class="settings-card"><h3>New student login</h3><p class="sub">Share this temporary password with ${esc(issuedCredential.name)} securely. It is shown only in this admin session.</p><p><b>Phone:</b> ${esc(issuedCredential.phone)}<br><b>Temporary password:</b> <code>${esc(issuedCredential.password)}</code></p><button class="btn ghost sm" type="button" data-dismiss-credential>Dismiss</button></div>`
        : '';
      box.innerHTML = `${credentialNotice}
        <form id="studentForm" class="settings-card"><h3>Add student and assign a bed</h3><p class="sub">Creates a login, checks the student into an available bed, and creates the initial rent invoice.</p><div class="form-grid">
          <label><span>Full name</span><input class="inp" name="name" minlength="2" maxlength="80" required></label>
          <label><span>Pakistan CNIC</span><input class="inp" name="cnic" placeholder="35202-1234567-1" required></label>
          <label><span>Phone / login</span><input class="inp" name="phone" type="tel" placeholder="03xx-xxxxxxx" required></label>
          <label><span>Email (optional)</span><input class="inp" name="email" type="email"></label>
          <label><span>University / college</span><input class="inp" name="university" list="sahiwalInstitutions" required></label>
          <label><span>Department</span><input class="inp" name="department" required></label>
          <label><span>Semester</span><input class="inp" name="semester" type="number" min="1" max="12" step="1" required></label>
          <label><span>Available room / bed</span><select class="inp" name="seat" required ${availableSeats.length ? '' : 'disabled'}><option value="">${availableSeats.length ? 'Choose a bed' : 'No beds available'}</option>${availableSeats.map(seat => `<option value="${esc(seat.room)}:${seat.bed}">Room ${esc(seat.room)} · Bed ${seat.bed}</option>`).join('')}</select></label>
        </div><button class="btn" type="submit" ${availableSeats.length ? '' : 'disabled'}>Add student and check in</button></form>
        <div class="tw"><table><thead><tr><th>Student</th><th>CNIC</th><th>University / department</th><th>Semester</th><th>Room</th><th>Account</th><th>Action</th></tr></thead><tbody>${matchingStudents.length ? matchingStudents.map(student => {
          const booking = student.activeBooking;
          const room = booking ? `Room ${esc(booking.roomLabel)} · Bed ${esc(booking.bed)}` : '—';
          return `<tr><td><b>${esc(student.name)}</b><br><small>${esc(student.phone)}${student.email ? ` · ${esc(student.email)}` : ''}</small></td><td>${esc(student.cnic || '—')}</td><td>${esc(student.university || '—')}<br><small>${esc(student.department || '—')}</small></td><td>${esc(student.semester || '—')}</td><td>${room}</td><td><span class="pill ${pillClass(student.isActive ? 'active' : 'cancelled')}">${student.isActive ? 'Active' : 'Inactive'}</span></td><td><button class="btn ghost sm" type="button" data-student-id="${esc(student._id)}" data-student-active="${student.isActive ? 'false' : 'true'}">${student.isActive ? 'Remove' : 'Reactivate'}</button></td></tr>`;
        }).join('') : '<tr><td colspan="7">No students match this filter.</td></tr>'}</tbody></table></div>`;
    } else if (tab === 'p') {
      box.innerHTML = renderPaymentsAdmin(payments, bookings, hostel);
    } else {
      box.innerHTML = `<form id="announcementForm" class="settings-card announcement-form"><h3>Send hostel announcement</h3><p class="sub">Publish hostel news to all active student notification inboxes. Verified students also receive email if SMTP is configured.</p><label><span>Title</span><input class="inp" name="title" minlength="3" maxlength="120" required placeholder="e.g. Hostel maintenance notice"></label><label><span>Announcement</span><textarea class="inp" name="message" minlength="3" maxlength="1000" rows="5" required placeholder="Write the announcement for residents"></textarea></label><button class="btn" type="submit">Publish announcement</button></form>`;
    }
  } catch (error) { toast(error.message); }
}

$('#ab').addEventListener('click', async e => {
  const studentAction = e.target.closest('[data-student-id]');
  if (studentAction) {
    const active = studentAction.dataset.studentActive === 'true';
    if (!active && !confirm('Deactivate this student, cancel active bookings, and release their bed? Historical invoices and bookings will be kept.')) return;
    try {
      await api(`/admin/students/${encodeURIComponent(studentAction.dataset.studentId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ active })
      });
      await loadRooms(); await renderAdmin(); refresh();
      toast(active ? 'Student account reactivated' : 'Student deactivated; bed released and history retained');
    } catch (error) { toast(error.message); }
    return;
  }
  if (e.target.closest('[data-dismiss-credential]')) {
    issuedCredential = null;
    await renderAdmin();
    return;
  }
  const b = e.target.closest('.tb'); if (!b || b.disabled) return;
  const r = S.rooms.find(x => x.label === b.dataset.r), bed = r.beds[+b.dataset.b], status = bed ? 'available' : 'maintenance';
  try { await api(`/rooms/${encodeURIComponent(r.label)}/beds/${BED[+b.dataset.b]}`, { method: 'PATCH', body: JSON.stringify({ status }) }); await loadRooms(); await renderAdmin(); refresh(); }
  catch (error) { toast(error.message); }
});
$('#ab').addEventListener('change', async e => {
  if (e.target.dataset.payment) return;
  const bookingRef = e.target.dataset.bookingStatus;
  if (bookingRef) {
    try {
      await api(`/bookings/${encodeURIComponent(bookingRef)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: e.target.value })
      });
      await loadRooms(); await renderAdmin(); refresh();
      toast('Booking status updated');
    } catch (error) { toast(error.message); await renderAdmin(); }
    return;
  }
  const ticket = e.target.dataset.s; if (!ticket) return;
  try { await api(`/complaints/${encodeURIComponent(ticket)}/status`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) }); await renderAdmin(); toast('Complaint status updated'); }
  catch (error) { toast(error.message); }
});

function renderPaymentsAdmin(payments, bookings, hostel) {
  const active = bookings.filter(b => ['pending', 'confirmed', 'checked_in'].includes(b.status));
  const accounts = hostel.paymentAccounts || {};
  const field = (channel, label, key, value = '') => {
    const name = `${channel ? `${channel}.` : ''}${key}`;
    return key === 'enabled'
      ? `<label class="account-field check-field"><input type="checkbox" name="${name}" ${value ? 'checked' : ''}><span>${label}</span></label>`
      : `<label class="account-field"><span>${label}</span><input class="inp" name="${name}" value="${esc(value || '')}"></label>`;
  };
  const invoiceRows = payments.length
    ? `<div class="tw"><table><thead><tr><th>Invoice</th><th>Student</th><th>Booking</th><th>Month</th><th>Amount</th><th>Payment reference</th><th>Status</th></tr></thead><tbody>${payments.map(p => `<tr><td><b>${esc(p.receiptNo)}</b></td><td>${esc(p.user && p.user.name || '—')}<br><small>${esc(p.user && p.user.phone || '')}</small></td><td>${esc(p.booking && p.booking.roomLabel || '—')} · ${esc(p.booking && p.booking.bed || '')}</td><td>${esc(p.month)}</td><td>PKR ${Number(p.amount).toLocaleString()}</td><td>${esc(p.method)}<br><small>${esc(p.transactionRef || '—')}</small></td><td><select class="inp" data-payment="${esc(p._id)}" aria-label="Invoice status">${['pending', 'awaiting_verification', 'paid', 'overdue'].map(s => `<option value="${s}" ${s === p.status ? 'selected' : ''}>${s.replace('_', ' ')}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`
    : '<p class="empty">No invoices yet.</p>';
  return `<div class="admin-payment-tools">
    <form id="invoiceForm" class="settings-card"><h3>Create monthly invoice</h3><p class="sub">Generate a rent invoice for an active booking.</p><div class="form-grid">
      <label><span>Active booking</span><select class="inp" name="bookingRef" required>${active.map(b => `<option value="${esc(b.bookingRef)}">${esc(b.student.name)} · ${esc(b.roomLabel)} Bed ${esc(b.bed)} · ${esc(b.bookingRef)}</option>`).join('')}</select></label>
      <label><span>Billing month</span><input class="inp" name="month" type="month" value="${new Date().toISOString().slice(0, 7)}" required></label>
      <label><span>Amount (PKR)</span><input class="inp" name="amount" type="number" min="0" step="1" value="${active.length ? active[0].rentPerMonth : 5000}" required></label>
      <label><span>Due date</span><input class="inp" name="dueDate" type="date"></label>
    </div><button class="btn" type="submit" ${active.length ? '' : 'disabled'}>Create invoice</button></form>

    <form id="accountsForm" class="settings-card"><h3>Payment account details</h3><p class="sub">Enabled details appear to residents in the invoice and payment area. Keep them blank until verified.</p>
      <div class="account-grid">
        <fieldset><legend>Easypaisa</legend>${field('easypaisa', 'Enable Easypaisa', 'enabled', accounts.easypaisa && accounts.easypaisa.enabled)}${field('easypaisa', 'Account title', 'accountTitle', accounts.easypaisa && accounts.easypaisa.accountTitle)}${field('easypaisa', 'Mobile / account number', 'accountNumber', accounts.easypaisa && accounts.easypaisa.accountNumber)}</fieldset>
        <fieldset><legend>JazzCash</legend>${field('jazzcash', 'Enable JazzCash', 'enabled', accounts.jazzcash && accounts.jazzcash.enabled)}${field('jazzcash', 'Account title', 'accountTitle', accounts.jazzcash && accounts.jazzcash.accountTitle)}${field('jazzcash', 'Mobile / account number', 'accountNumber', accounts.jazzcash && accounts.jazzcash.accountNumber)}</fieldset>
        <fieldset><legend>Bank transfer</legend>${field('bank', 'Enable bank transfer', 'enabled', accounts.bank && accounts.bank.enabled)}${field('bank', 'Bank name', 'bankName', accounts.bank && accounts.bank.bankName)}${field('bank', 'Account title', 'accountTitle', accounts.bank && accounts.bank.accountTitle)}${field('bank', 'Account number', 'accountNumber', accounts.bank && accounts.bank.accountNumber)}${field('bank', 'IBAN', 'iban', accounts.bank && accounts.bank.iban)}</fieldset>
      </div>
      <label><span>Payment instructions</span><textarea class="inp" name="paymentInstructions" rows="2">${esc(hostel.paymentInstructions || '')}</textarea></label>
      <button class="btn" type="submit">Save payment details</button>
    </form>
  </div>
  <h3>Invoices &amp; payment submissions</h3>${invoiceRows}`;
}

$('#ab').addEventListener('submit', async e => {
  if (e.target.id === 'studentForm') {
    e.preventDefault();
    const values = new FormData(e.target);
    const [roomLabel, bed] = String(values.get('seat') || '').split(':');
    try {
      const result = await api('/admin/students', {
        method: 'POST',
        body: JSON.stringify({
          name: values.get('name'),
          phone: values.get('phone'),
          cnic: values.get('cnic'),
          email: values.get('email'),
          university: values.get('university'),
          department: values.get('department'),
          semester: Number(values.get('semester')),
          roomLabel,
          bed
        })
      });
      issuedCredential = {
        name: result.student.name,
        phone: result.student.phone,
        password: result.temporaryPassword
      };
      await loadRooms(); await renderAdmin(); refresh();
      toast('Student added, checked in, and initial invoice created');
    } catch (error) { toast(error.message); }
    return;
  }
  if (e.target.id === 'announcementForm') {
    e.preventDefault(); const form = new FormData(e.target);
    try {
      const result = await api('/announcements', { method: 'POST', body: JSON.stringify({ title: form.get('title'), message: form.get('message') }) });
      toast(`Announcement sent to ${result.recipients} student(s); ${result.emailsQueued} email(s) queued.`);
      await renderAdmin();
    } catch (error) { toast(error.message); }
  }
  if (e.target.id === 'invoiceForm') {
    e.preventDefault(); const form = new FormData(e.target);
    const payload = { bookingRef: form.get('bookingRef'), month: form.get('month'), amount: Number(form.get('amount')), dueDate: form.get('dueDate') || undefined };
    try { await api('/payments', { method: 'POST', body: JSON.stringify(payload) }); toast('Invoice created'); await renderAdmin(); }
    catch (error) { toast(error.message); }
  }
  if (e.target.id === 'accountsForm') {
    e.preventDefault(); const form = new FormData(e.target), read = (channel, key) => form.get(`${channel ? `${channel}.` : ''}${key}`) || '';
    const enabled = channel => form.has(`${channel}.enabled`);
    const paymentAccounts = {
      easypaisa: { enabled: enabled('easypaisa'), accountTitle: read('easypaisa', 'accountTitle'), accountNumber: read('easypaisa', 'accountNumber') },
      jazzcash: { enabled: enabled('jazzcash'), accountTitle: read('jazzcash', 'accountTitle'), accountNumber: read('jazzcash', 'accountNumber') },
      bank: { enabled: enabled('bank'), bankName: read('bank', 'bankName'), accountTitle: read('bank', 'accountTitle'), accountNumber: read('bank', 'accountNumber'), iban: read('bank', 'iban') }
    };
    try { await api('/hostel/payment-accounts', { method: 'PATCH', body: JSON.stringify({ paymentAccounts, paymentInstructions: read('', 'paymentInstructions') }) }); toast('Payment details saved'); await renderAdmin(); }
    catch (error) { toast(error.message); }
  }
});

$('#ab').addEventListener('change', async e => {
  const id = e.target.dataset.payment; if (!id) return;
  try { await api(`/payments/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) }); toast('Invoice status updated'); await renderAdmin(); }
  catch (error) { toast(error.message); }
});
