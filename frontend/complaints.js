/* Resident complaint submission and public ticket tracking. */
const complaintLinks = [$('#complaintOpen'), $('#footerComplaint'), $('#gateComplaintOpen'), $('#faqComplaintOpen')].filter(Boolean);
complaintLinks.forEach(link => link.addEventListener('click', e => {
  e.preventDefault();
  show('#complaintCenter');
}));

const setComplaintStatus = (element, message, kind = '') => {
  element.className = `sub complaint-status ${kind}`;
  element.textContent = message;
};

$('#complaintForm').onsubmit = async e => {
  e.preventDefault();
  const status = $('#complaintSubmitStatus');
  if (!ME || ME.role !== 'student') {
    setComplaintStatus(status, 'Sign in with your student account before submitting a complaint.', 'error');
    return;
  }
  const form = e.currentTarget;
  const values = new FormData(form);
  const body = {
    roomLabel: String(values.get('roomLabel') || '').trim().toUpperCase(),
    category: values.get('category'),
    description: String(values.get('description') || '').trim()
  };
  try {
    const complaint = await api('/complaints', { method: 'POST', body: JSON.stringify(body) });
    form.reset();
    setComplaintStatus(status, `Complaint submitted. Save ticket ID ${complaint.ticketId} to track its status.`, 'success');
  } catch (error) {
    setComplaintStatus(status, error.message, 'error');
  }
};

$('#ticketTrackForm').onsubmit = async e => {
  e.preventDefault();
  const status = $('#ticketTrackStatus');
  const ticketId = String(new FormData(e.currentTarget).get('ticketId') || '').trim().toUpperCase();
  try {
    const complaint = await api(`/complaints/track/${encodeURIComponent(ticketId)}`);
    const created = new Date(complaint.createdAt);
    const lines = [
      `Ticket ${complaint.ticketId}`,
      `Status: ${complaint.status}`,
      `Issue: ${complaint.category}`,
      `Submitted: ${Number.isNaN(created.getTime()) ? 'Unknown' : created.toLocaleString()}`
    ];
    if (complaint.resolvedAt) lines.push(`Resolved: ${new Date(complaint.resolvedAt).toLocaleString()}`);
    setComplaintStatus(status, lines.join('\n'), 'success');
  } catch (error) {
    setComplaintStatus(status, error.message, 'error');
  }
};
