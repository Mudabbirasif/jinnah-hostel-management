/* Authentication: password login, email-code login, registration with email verification, session restore, portal and notifications. */
let ME = null;
const err = (t, ok = false) => { const el = $('#ae'); el.textContent = t; el.classList.toggle('ok', !!ok); };
let notificationTimer = null;
let seenNotificationIds = null;

function enter(u, token) {
  ME = u; if (token) localStorage.setItem(TOKEN_KEY, token);
  err(''); document.body.classList.remove('locked');
  $('#hi').hidden = false; $('#hi').textContent = 'Hi, ' + u.name.split(' ')[0]; $('#hi').title = u.name;
  $('#out').hidden = false; $('#myAccount').hidden = u.role === 'admin'; $('#notificationsBell').hidden = u.role === 'admin';
  startNotificationPolling();
}
function signOut() {
  if (notificationTimer) clearInterval(notificationTimer); notificationTimer = null; seenNotificationIds = null;
  localStorage.removeItem(TOKEN_KEY); ME = null;
  $('#ad').classList.remove('on'); $('#portal').classList.remove('on'); $('#notificationsPanel').classList.remove('on'); $('#complaintCenter').classList.remove('on');
  $('#hi').hidden = true; $('#out').hidden = true; $('#myAccount').hidden = true; $('#notificationsBell').hidden = true;
  mode('l'); document.body.classList.add('locked');
}
function mode(m) {
  $('#lgF').hidden = m !== 'l'; $('#emailLoginF').hidden = true; $('#signupVerifyF').hidden = true; $('#suF').hidden = m !== 's';
  $$('.chip[data-a]').forEach(c => c.classList.toggle('on', c.dataset.a === m)); err('');
}
document.addEventListener('click', e => { const a = e.target.closest('[data-a]'); if (a) { e.preventDefault(); mode(a.dataset.a); } });

async function loginUser(phone, password) {
  const result = await api('/auth/login', { method: 'POST', body: JSON.stringify({ identifier: phone, password }) });
  enter(result.user, result.token);
  refresh();
  return result.user;
}
$('#lgF').onsubmit = async e => { e.preventDefault(); try { await loginUser($('#lp').value.trim(), $('#lw').value); e.target.reset(); } catch (error) { err(error.message); } };

const PASSWORD_POLICY = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}$/;
let signupEmail = '';
$('#suF').onsubmit = async e => {
  e.preventDefault();
  const n = $('#sn').value.trim(), p = $('#sp').value.trim(), w = $('#sw').value, cnic = $('#scnic').value.trim(), email = $('#semail').value.trim().toLowerCase();
  if (!/^[0-9+\-\s]{10,15}$/.test(p)) return err('Enter a valid phone number');
  if (!/^\d{5}-?\d{7}-?\d$/.test(cnic)) return err('Enter a valid 13-digit Pakistan CNIC');
  if (!PASSWORD_POLICY.test(w)) return err('Password needs 8–72 characters, uppercase, lowercase, a number, and a special character');
  if (w !== $('#sc').value) return err('Passwords do not match');
  try {
    const result = await api('/auth/register', { method: 'POST', body: JSON.stringify({ name: n, phone: p, password: w, cnic, email }) });
    signupEmail = result.email; $('#signupEmailLabel').textContent = signupEmail; $('#suF').hidden = true; $('#signupVerifyF').hidden = false;
    err('Verification code sent. Check your email.', true);
  } catch (error) {
    if (error.status === 409 && /CNIC/i.test(error.message)) alert('An account with this CNIC already exists. Please log in instead.');
    else err(error.message);
  }
};
$('#scnic').addEventListener('input', e => {
  const input = e.target, caret = input.selectionStart || input.value.length;
  const digitsBeforeCaret = input.value.slice(0, caret).replace(/\D/g, '').length;
  const digits = input.value.replace(/\D/g, '').slice(0, 13);
  const formatted = digits.slice(0, 5) + (digits.length > 5 ? `-${digits.slice(5, 12)}` : '') + (digits.length > 12 ? `-${digits.slice(12)}` : '');
  if (input.value !== formatted) {
    input.value = formatted;
    const nextCaret = Math.min(formatted.length, digitsBeforeCaret + (digitsBeforeCaret > 5 ? 1 : 0) + (digitsBeforeCaret > 12 ? 1 : 0));
    input.setSelectionRange(nextCaret, nextCaret);
  }
});

async function finishEmailLogin(result) {
  enter(result.user, result.token); refresh();
  $('#lgF').reset(); $('#emailLoginF').reset(); $('#loginCodeFields').hidden = true;
}
$('#emailLoginToggle').onclick = () => { $('#lgF').hidden = true; $('#emailLoginF').hidden = false; err(''); $('#loginEmail').focus(); };
$('#passwordLoginToggle').onclick = e => { e.preventDefault(); $('#emailLoginF').hidden = true; $('#lgF').hidden = false; err(''); };
$('#sendLoginCode').onclick = async () => {
  const email = $('#loginEmail').value.trim().toLowerCase();
  if (!email) return err('Enter your email address');
  try {
    await api('/auth/email/send-login-code', { method: 'POST', body: JSON.stringify({ email }) });
    $('#loginCodeFields').hidden = false; err('If this verified email has an account, a code has been sent.', true);
  } catch (error) { err(error.message); }
};
$('#emailLoginF').onsubmit = async e => {
  e.preventDefault();
  try {
    const result = await api('/auth/email/verify', { method: 'POST', body: JSON.stringify({ email: $('#loginEmail').value.trim(), code: $('#loginEmailCode').value, purpose: 'login' }) });
    await finishEmailLogin(result);
  } catch (error) { err(error.message); }
};
$('#signupVerifyF').onsubmit = async e => {
  e.preventDefault();
  try {
    const result = await api('/auth/email/verify', { method: 'POST', body: JSON.stringify({ email: signupEmail, code: $('#signupEmailCode').value, purpose: 'signup' }) });
    enter(result.user, result.token); e.target.reset(); $('#suF').reset(); signupEmail = ''; refresh(); toast('Email verified. Your account is ready.');
  } catch (error) { err(error.message); }
};
$('#resendSignupCode').onclick = async () => {
  try {
    await api('/auth/email/resend', { method: 'POST', body: JSON.stringify({ email: signupEmail }) });
    err('If the account needs verification, a new code has been sent.', true);
  } catch (error) { err(error.message); }
};

$('#out').onclick = signOut;
$('#myAccount').onclick = async () => { show('#portal'); await renderMyAccount(); };

function pillClass(status) {
  const s = String(status || '').toLowerCase();
  if (['paid', 'confirmed', 'checked_in', 'active'].includes(s)) return 'ok';
  if (s === 'overdue') return 'danger';
  if (['pending', 'awaiting_verification'].includes(s)) return 'warn';
  if (['cancelled', 'rejected'].includes(s)) return 'danger';
  return 'info';
}

async function renderMyAccount() {
  const box = $('#portalBody');
  box.innerHTML = '<p class="empty">Loading your account…</p>';
  try {
    const [bookings, payments, hostel] = await Promise.all([
      api('/bookings/mine'), api('/payments/mine'), api('/hostel/payment-accounts')
    ]);
    const account = hostel.paymentAccounts || {};
    const methodList = [
      ['easypaisa', 'Easypaisa', account.easypaisa],
      ['jazzcash', 'JazzCash', account.jazzcash],
      ['bank_transfer', 'Bank transfer', account.bank]
    ].filter(([, label, item]) => item && item.enabled);
    const accountsMarkup = methodList.map(([key, label, item]) => `<div class="payment-account"><strong>${label}</strong>${item.bankName ? `<small>${esc(item.bankName)}</small>` : ''}<small>Account title: ${esc(item.accountTitle)}</small><small>Account number: ${esc(item.accountNumber)}</small>${item.iban ? `<small>IBAN: ${esc(item.iban)}</small>` : ''}</div>`).join('');

    const bookingMarkup = bookings.length
      ? bookings.map(b => {
        const uploads = [];
        if (b.student.profilePhoto) uploads.push(bookingUploadButton(b.bookingRef, b.student.profilePhoto, 'View profile photo'));
        (b.attachments || []).forEach(file => uploads.push(bookingUploadButton(b.bookingRef, file, file.originalName)));
        return `<div class="booking-row">
          <div class="booking-main"><small>Booking ref</small><b>${esc(b.bookingRef)}</b><span>Room ${esc(b.roomLabel)} · Bed ${esc(b.bed)}</span></div>
          <div class="booking-meta"><span class="pill ${pillClass(b.status)}">${esc(String(b.status).replace('_', ' '))}</span><small>PKR ${Number(b.rentPerMonth).toLocaleString()} / month</small></div>
          ${uploads.length ? `<div class="booking-files">${uploads.join('')}</div>` : ''}
        </div>`;
      }).join('')
      : '<p class="empty">No bookings found.</p>';

    const paymentMarkup = payments.length
      ? payments.map(p => {
        const canSubmit = ['pending', 'overdue'].includes(p.status);
        const due = p.dueDate ? ` · Due ${new Date(p.dueDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : '';
        return `<div class="payment-card">
          <div class="payment-head"><div><small>Invoice</small><b>${esc(p.receiptNo)}</b></div><span class="pill ${pillClass(p.status)}">${esc(String(p.status).replace('_', ' '))}</span></div>
          <p class="payment-meta">${icon('bed')} Room ${esc(p.booking && p.booking.roomLabel || '—')} · Bed ${esc(p.booking && p.booking.bed || '—')} <span>·</span> PKR ${Number(p.amount).toLocaleString()}</p>
          ${p.transactionRef ? `<p class="payment-ref">Transaction ref: ${esc(p.transactionRef)}</p>` : ''}
          <p class="payment-due">${icon('calendar')} ${esc(p.month)}${due}</p>
          ${canSubmit && methodList.length ? `<form class="payment-submit" data-payment="${esc(p._id)}">
            <label><span>Payment method</span><select class="inp" name="method" required>${methodList.map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label>
            <label><span>Transaction / reference number</span><input class="inp" name="transactionRef" minlength="4" maxlength="100" required placeholder="Transfer receipt or reference"></label>
            <button class="btn" type="submit">Submit for verification</button>
          </form>` : ''}
        </div>`;
      }).join('')
      : '<p class="empty">No invoices found. Your hostel will add invoices here.</p>';

    box.innerHTML = `<section class="portal-section"><h4>Your bookings</h4><div class="booking-list">${bookingMarkup}</div></section>
      <section class="portal-section"><h4>Pay by QR, bank or mobile wallet</h4>
        <div class="payment-qr-card"><img src="images/payment-qr.png" alt="Hostel payment QR code"><div><b>Scan to pay</b><span>Scan this QR with your supported payment app, then submit the transfer reference on the invoice.</span><a href="images/payment-qr.png" download="jinnah-hostel-payment-qr.png">${icon('image')} Download QR</a></div></div>
        ${hostel.paymentInstructions ? `<p class="payment-note">${icon('info')}<span>${esc(hostel.paymentInstructions)}</span></p>` : ''}
        ${accountsMarkup ? `<div class="payment-accounts">${accountsMarkup}</div>` : '<p class="empty">Additional bank / mobile-wallet details have not been set up yet.</p>'}
      </section>
      <section class="portal-section"><h4>Invoices</h4><div class="invoice-list">${paymentMarkup}</div></section>`;
  } catch (error) { box.innerHTML = `<p class="err">${esc(error.message)}</p>`; }
}

$('#portalBody').addEventListener('submit', async e => {
  const form = e.target.closest('.payment-submit'); if (!form) return;
  e.preventDefault(); const values = new FormData(form);
  try {
    const result = await api(`/payments/${encodeURIComponent(form.dataset.payment)}/submit`, {
      method: 'POST', body: JSON.stringify({ method: values.get('method'), transactionRef: values.get('transactionRef') })
    });
    toast(`Payment submitted for review · ${result.receiptNo}`);
    await renderMyAccount();
  } catch (error) { toast(error.message); }
});

async function refreshNotifications() {
  if (!ME || ME.role === 'admin') return;
  try {
    const result = await api('/notifications/mine');
    const items = result.items || [];
    $('#notificationBadge').textContent = result.unreadCount > 99 ? '99+' : result.unreadCount;
    $('#notificationBadge').hidden = !result.unreadCount;
    $('#notificationsList').innerHTML = items.length
      ? items.map(item => `<article class="notification-item ${item.readAt ? '' : 'unread'}" data-notification="${esc(item._id)}"><span class="notif-dot" aria-hidden="true"></span><div><b>${esc(item.title)}</b><small>${new Date(item.createdAt).toLocaleString()}</small><p>${esc(item.message)}</p></div></article>`).join('')
      : '<p class="empty">No announcements yet. Hostel notices and rent reminders will appear here.</p>';
    if (seenNotificationIds) {
      items.filter(item => !seenNotificationIds.has(item._id)).forEach(item => {
        toast(item.title);
        if ('Notification' in window && window.Notification.permission === 'granted') new window.Notification(item.title, { body: item.message });
      });
    }
    seenNotificationIds = new Set(items.map(item => item._id));
  } catch (error) { console.warn('Unable to refresh hostel notifications:', error.message); }
}
function startNotificationPolling() {
  if (notificationTimer) clearInterval(notificationTimer);
  notificationTimer = null; seenNotificationIds = null;
  if (!ME || ME.role === 'admin') return;
  refreshNotifications();
  notificationTimer = setInterval(refreshNotifications, 30_000);
}
$('#notificationsBell').onclick = async () => {
  show('#notificationsPanel'); await refreshNotifications();
  if ('Notification' in window && window.Notification.permission === 'default') await window.Notification.requestPermission();
};
$('#markAllNotificationsRead').onclick = async () => {
  try { await api('/notifications/read-all', { method: 'PATCH' }); await refreshNotifications(); }
  catch (error) { toast(error.message); }
};
$('#notificationsList').addEventListener('click', async e => {
  const item = e.target.closest('[data-notification]'); if (!item) return;
  try { await api(`/notifications/${encodeURIComponent(item.dataset.notification)}/read`, { method: 'PATCH' }); await refreshNotifications(); }
  catch (error) { toast(error.message); }
});

async function restoreSession() {
  if (!localStorage.getItem(TOKEN_KEY)) return;
  try { const result = await api('/auth/me'); enter(result.user); }
  catch (error) { if (error.status === 401) localStorage.removeItem(TOKEN_KEY); else throw error; }
}
