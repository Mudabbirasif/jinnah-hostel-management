const nodemailer = require('nodemailer');
let transporter;

function isConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter() {
  if (!isConfigured()) {
    const error = new Error('Email is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/.env.');
    error.status = 503;
    throw error;
  }
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
  }
  return transporter;
}

async function sendVerificationCode(email, code, purpose) {
  const mailer = getTransporter();
  const subject = purpose === 'signup'
    ? 'Verify your Jinnah Hostel email'
    : 'Your Jinnah Hostel login code';

  await mailer.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to: email,
    subject,
    text: `Your Jinnah Hostel verification code is ${code}. It expires in 10 minutes. If you did not request this, ignore this email.`,
    html: `<p>Your Jinnah Hostel verification code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${code}</p><p>This code expires in 10 minutes. If you did not request this, ignore this email.</p>`
  });
}

async function sendHostelEmail({ to, subject, text, html }) {
  if (!isConfigured()) return false;
  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
    html
  });
  return true;
}

module.exports = { isConfigured, sendVerificationCode, sendHostelEmail };
