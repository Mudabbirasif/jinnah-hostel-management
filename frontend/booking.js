/* Booking modal (floor > room > bed), confirmation and invoice payment submission. */
const fS = $('#bf'), rS = $('#br'), bS = $('#bb');
const profilePhotoInput = $('#profilePhotoInput');
const attachmentInput = $('#bookingAttachments');
const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;
let livePhotoStream = null;
let capturedProfilePhoto = null;
let photoPreviewUrl = null;
fS.innerHTML = FL.map((n, i) => `<option value="${i}">${n}</option>`).join('');
function fillRooms(sel) {
  const rs = S.rooms.filter(r => r.f === +fS.value && free(r).length);
  rS.innerHTML = rs.length ? rs.map(r => `<option>${r.label}</option>`).join('') : '<option value="">None free</option>';
  if (sel) rS.value = sel; fillBeds();
}
function fillBeds(sel) {
  const r = S.rooms.find(x => x.label === rS.value);
  bS.innerHTML = r ? free(r).map(j => `<option value="${j}">Bed ${BED[j]}</option>`).join('') : '<option value="">—</option>';
  if (sel != null) bS.value = sel;
}
fS.onchange = () => fillRooms(); rS.onchange = () => fillBeds();
function stopLiveCamera() {
  if (livePhotoStream) livePhotoStream.getTracks().forEach(track => track.stop());
  livePhotoStream = null;
  $('#liveCameraVideo').srcObject = null;
  $('#liveCameraPanel').hidden = true;
}
function setPhotoPreview(file) {
  if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
  photoPreviewUrl = file ? URL.createObjectURL(file) : null;
  $('#profilePhotoPreview').src = photoPreviewUrl || '';
  $('#profilePhotoPreview').hidden = !photoPreviewUrl;
}
function resetBookingUploads() {
  stopLiveCamera();
  capturedProfilePhoto = null;
  profilePhotoInput.value = '';
  attachmentInput.value = '';
  $('#attachmentList').replaceChildren();
  setPhotoPreview(null);
}
profilePhotoInput.addEventListener('change', e => {
  stopLiveCamera();
  capturedProfilePhoto = null;
  const file = e.target.files[0];
  if (!file) return setPhotoPreview(null);
  if (file.size > MAX_UPLOAD_SIZE || (file.type && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
    e.target.value = '';
    setPhotoPreview(null);
    toast('Choose a JPG, PNG, or WebP profile photo no larger than 5 MB');
    return;
  }
  setPhotoPreview(file);
});
attachmentInput.addEventListener('change', e => {
  const files = [...e.target.files];
  const supported = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (files.length > 3 || files.some(file => file.size > MAX_UPLOAD_SIZE || (file.type && !supported.includes(file.type)))) {
    e.target.value = '';
    $('#attachmentList').replaceChildren();
    toast('Choose up to 3 JPG, PNG, WebP, or PDF files, each no larger than 5 MB');
    return;
  }
  $('#attachmentList').innerHTML = files.map(file => `<li>${esc(file.name)} <small>(${(file.size / (1024 * 1024)).toFixed(2)} MB)</small></li>`).join('');
});
$('#startLiveCamera').onclick = async () => {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    toast('Live camera requires HTTPS or localhost. You can choose a photo file instead.');
    return;
  }
  stopLiveCamera();
  try {
    livePhotoStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'user' } }, audio: false });
    $('#liveCameraVideo').srcObject = livePhotoStream;
    $('#liveCameraPanel').hidden = false;
  } catch (error) {
    toast(`Could not access the camera: ${error.message}`);
  }
};
$('#captureLivePhoto').onclick = () => {
  const video = $('#liveCameraVideo');
  if (!livePhotoStream || !video.videoWidth || !video.videoHeight) return toast('Wait for the camera preview before capturing');
  const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const context = canvas.getContext('2d');
  if (!context) return toast('Could not prepare the live photo');
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  canvas.toBlob(blob => {
    if (!blob) return toast('Could not capture the live photo');
    capturedProfilePhoto = new File([blob], `profile-${Date.now()}.jpg`, { type: 'image/jpeg' });
    profilePhotoInput.value = '';
    setPhotoPreview(capturedProfilePhoto);
    stopLiveCamera();
  }, 'image/jpeg', 0.85);
};
$('#stopLiveCamera').onclick = stopLiveCamera;
$('#bk').addEventListener('click', e => {
  if (e.target === e.currentTarget || e.target.closest('[data-x]')) stopLiveCamera();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') stopLiveCamera(); });
function openBook(label, bed) {
  resetBookingUploads();
  const r = S.rooms.find(x => x.label === label); fS.value = r.f; fillRooms(label); if (bed != null) fillBeds(bed);
  if (ME) { $('#bn').value = ME.name; $('#bp').value = ME.phone; }
  $('#bkForm').hidden = false; $('#bkOk').hidden = true; show('#bk');
}
$('#bkForm').onsubmit = async e => {
  e.preventDefault();
  const r = S.rooms.find(x => x.label === rS.value), i = bS.value;
  if (!r || i === '' || r.beds[+i]) return toast('Please choose a free bed');
  const student = { name: $('#bn').value.trim(), cnicOrId: $('#bc').value.trim(), phone: $('#bp').value.trim(), university: $('#bu').value };
  const request = new FormData();
  request.append('roomLabel', r.label);
  request.append('bed', BED[+i]);
  request.append('studentName', student.name);
  request.append('studentCnicOrId', student.cnicOrId);
  request.append('studentPhone', student.phone);
  request.append('studentUniversity', student.university);
  const photo = capturedProfilePhoto || profilePhotoInput.files[0];
  if (photo) request.append('profilePhoto', photo, photo.name);
  [...attachmentInput.files].forEach(file => request.append('attachments', file, file.name));
  const submitButton = e.submitter || e.target.querySelector('[type="submit"]');
  submitButton.disabled = true;
  let result;
  try { result = await api('/bookings', { method: 'POST', body: request }); }
  catch (error) { toast(error.message); await loadRooms(); refresh(); return; }
  finally { submitButton.disabled = false; }
  const { booking, invoice } = result;
  $('#bkForm').hidden = true; $('#bkOk').hidden = false;
  $('#bkOk').innerHTML = `<div class="booking-confirm">
    <span class="confirm-badge">${icon('checkCircle')}</span>
    <h3>Seat reserved!</h3>
    <p class="sub">${esc(student.name)}, your bed is held: <b>Room ${r.label} · Bed ${BED[+i]}</b>.<br>Booking reference <b class="ref">${esc(booking.bookingRef)}</b></p>
    <div id="bookingPayment"><p class="empty">Loading invoice and payment methods…</p></div>
    <div class="confirm-actions">
      <a class="btn ghost" target="_blank" rel="noopener" href="${waLink(`Hi Jinnah Hostel, I booked Room ${r.label} Bed ${BED[+i]} (Ref ${booking.bookingRef}). Name: ${student.name}.`)}">${icon('whatsapp')} Ask on WhatsApp</a>
      <button class="btn" type="button" data-x>Done</button>
    </div>
  </div>`;
  showBookingPayment(invoice);
  e.target.reset(); resetBookingUploads(); await loadRooms(); refresh();
};

async function showBookingPayment(invoice) {
  const box = $('#bookingPayment');
  try {
    const { paymentAccounts = {}, paymentInstructions = '' } = await api('/hostel/payment-accounts');
    const methods = [
      ['easypaisa', 'Easypaisa', paymentAccounts.easypaisa],
      ['jazzcash', 'JazzCash', paymentAccounts.jazzcash],
      ['bank_transfer', 'Bank transfer', paymentAccounts.bank]
    ].filter(([, label, account]) => account && account.enabled);
    const accounts = methods.map(([key, label, account]) => `<div class="payment-account"><strong>${label}</strong>${account.bankName ? `<small>${esc(account.bankName)}</small>` : ''}<small>Account title: ${esc(account.accountTitle)}</small><small>Account number: ${esc(account.accountNumber)}</small>${account.iban ? `<small>IBAN: ${esc(account.iban)}</small>` : ''}</div>`).join('');
    const payForm = methods.length
      ? `<form class="booking-payment-form" data-invoice="${esc(invoice._id)}">
          <label><span>Paid using</span><select class="inp" name="method" required>${methods.map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label>
          <label><span>Transaction / reference number</span><input class="inp" name="transactionRef" minlength="4" maxlength="100" required placeholder="Transfer receipt or reference"></label>
          <button class="btn" type="submit">Submit payment for verification</button>
        </form>`
      : '<p class="empty">Online payment accounts have not been set up yet. Please contact the hostel to pay.</p>';
    const due = invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    box.innerHTML = `<div class="payment-card">
      <div class="payment-head">
        <div><small>Invoice</small><b>${esc(invoice.receiptNo)}</b></div>
        <div class="payment-amt"><small>Amount due</small><b>PKR ${Number(invoice.amount).toLocaleString()}</b></div>
      </div>
      <p class="payment-meta">${icon('calendar')} ${esc(invoice.month)}${due ? ` <span>·</span> Due ${due}` : ''}</p>
      <div class="payment-qr-card"><img src="images/payment-qr.png" alt="Hostel payment QR code"><div><b>Scan to pay</b><span>Scan this QR with your supported payment app, then submit the transfer reference below.</span><a href="images/payment-qr.png" download="jinnah-hostel-payment-qr.png">${icon('image')} Download QR</a></div></div>
      ${paymentInstructions ? `<p class="payment-note">${icon('info')}<span>${esc(paymentInstructions)}</span></p>` : ''}
      ${accounts ? `<div class="payment-accounts">${accounts}</div>` : ''}
      ${payForm}
      <p id="bookingPaymentStatus" class="sub" role="status"></p>
    </div>`;
  } catch (error) {
    box.innerHTML = `<div class="payment-card"><b>Invoice ${esc(invoice.receiptNo)}</b><p>Amount due: PKR ${Number(invoice.amount).toLocaleString()}</p><p class="err">Could not load online payment details: ${esc(error.message)}. Your invoice is saved and available under My bookings &amp; invoices.</p></div>`;
  }
}

$('#bkOk').addEventListener('submit', async e => {
  const form = e.target.closest('.booking-payment-form'); if (!form) return;
  e.preventDefault();
  const values = new FormData(form);
  try {
    const payment = await api(`/payments/${encodeURIComponent(form.dataset.invoice)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ method: values.get('method'), transactionRef: values.get('transactionRef') })
    });
    form.hidden = true;
    $('#bookingPaymentStatus').textContent = `Payment reference received. Invoice ${payment.receiptNo} is awaiting hostel verification.`;
  } catch (error) { toast(error.message); }
});
