const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const crypto = require('crypto');
const fs = require('fs');
const { Hostel, User, Room, Booking, Payment, Complaint, Facility, Review, EmailCode, Notification } = require('../models');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { isConfigured, sendVerificationCode, sendHostelEmail } = require('../utils/email');
const { createNotification } = require('../services/notifications');
const {
  parseBookingUploads,
  requestFiles,
  describeBookingFiles,
  deleteUploadedFiles,
  storedUploadPath
} = require('../services/bookingUploads');
const router = express.Router();
const ACTIVE_BOOKING = ['pending', 'confirmed', 'checked_in'];
const asyncRoute = handler => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const send = (res, data, status = 200) => res.status(status).json({ data });
const conflict = message => Object.assign(new Error(message), { status: 409 });
const notFound = message => Object.assign(new Error(message), { status: 404 });
const roomAvailability = room => ({
  label: room.label,
  floor: room.floor,
  floorName: room.floorName,
  capacity: room.capacity,
  rentPerSeat: room.rentPerSeat,
  beds: room.beds.map(bed => ({ label: bed.label, status: bed.status })),
  availableBeds: room.availableBeds,
  availableSeats: room.availableSeats,
  state: room.state
});

function createToken(user) {
  return jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function hashEmailCode(email, purpose, code) {
  return crypto.createHmac('sha256', process.env.JWT_SECRET)
    .update(`${email}:${purpose}:${code}`)
    .digest('hex');
}

async function issueEmailCode(user, purpose) {
  if (!isConfigured()) {
    const error = new Error('Email verification is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/.env.');
    error.status = 503;
    throw error;
  }
  const email = user.email.toLowerCase();
  const previous = await EmailCode.findOne({ email, purpose });
  if (previous && Date.now() - previous.createdAt.getTime() < 60_000)
    throw Object.assign(new Error('Please wait one minute before requesting another code.'), { status: 429 });

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await EmailCode.deleteMany({ email, purpose });
  const challenge = await EmailCode.create({
    email,
    user: user._id,
    purpose,
    codeHash: hashEmailCode(email, purpose, code),
    expiresAt: new Date(Date.now() + 10 * 60_000)
  });
  try {
    await sendVerificationCode(email, code, purpose);
  } catch (error) {
    await EmailCode.deleteOne({ _id: challenge._id });
    throw error;
  }
}

router.get('/health', (req, res) => send(res, { status: 'ok' }));

router.post('/auth/register', asyncRoute(async (req, res) => {
  const { name, phone, password, cnic, email, university } = req.body;
  if (!email || typeof email !== 'string')
    return res.status(400).json({ error: 'Email is required to verify your account' });
  const normalizedEmail = email.trim().toLowerCase();
  if (!isConfigured()) {
    const error = new Error('Email verification is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/.env.');
    error.status = 503;
    throw error;
  }
  const user = await User.create({ name, phone, password, cnic, email: normalizedEmail, university });
  await issueEmailCode(user, 'signup');
  send(res, { requiresEmailVerification: true, email: user.email }, 201);
}));

router.post('/auth/login', asyncRoute(async (req, res) => {
  const { identifier, phone, password } = req.body;
  const login = String(identifier || phone || '').trim();
  if (!login || !password) return res.status(400).json({ error: 'Phone/email and password are required' });
  const query = login.includes('@')
    ? { email: login.toLowerCase() }
    : { phone: login };
  const user = await User.findOne(query).select('+password');
  if (!user || !user.isActive || !(await user.comparePassword(password)))
    return res.status(401).json({ error: 'Phone/email or password is incorrect' });
  if (login.includes('@') && !user.isEmailVerified)
    return res.status(403).json({ error: 'Verify your email before logging in with it. Request an email verification code.' });
  send(res, { token: createToken(user), user });
}));

router.post('/auth/email/send-login-code', asyncRoute(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email))
    return res.status(400).json({ error: 'Enter a valid email address' });
  if (!isConfigured()) {
    const error = new Error('Email verification is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/.env.');
    error.status = 503;
    throw error;
  }
  const user = await User.findOne({ email, isActive: true, isEmailVerified: true });
  if (user) await issueEmailCode(user, 'login');
  send(res, { message: 'If this verified email has an account, a login code has been sent.' });
}));

router.post('/auth/email/resend', asyncRoute(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const user = await User.findOne({ email, role: 'student', isActive: true, isEmailVerified: false });
  if (user) await issueEmailCode(user, 'signup');
  send(res, { message: 'If the account needs email verification, a new code has been sent.' });
}));

router.post('/auth/email/verify', asyncRoute(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const code = String(req.body.code || '').trim();
  const purpose = req.body.purpose === 'signup' ? 'signup' : 'login';
  if (!/^\S+@\S+\.\S+$/.test(email) || !/^\d{6}$/.test(code))
    return res.status(400).json({ error: 'Enter a valid email and six-digit verification code' });

  const challenge = await EmailCode.findOne({ email, purpose }).select('+codeHash');
  if (!challenge || challenge.expiresAt <= new Date())
    return res.status(400).json({ error: 'Code expired or not found. Request a new code.' });
  if (challenge.attempts >= 5) {
    await EmailCode.deleteOne({ _id: challenge._id });
    return res.status(429).json({ error: 'Too many incorrect attempts. Request a new code.' });
  }
  const actualHash = Buffer.from(hashEmailCode(email, purpose, code), 'hex');
  const expectedHash = Buffer.from(challenge.codeHash, 'hex');
  if (actualHash.length !== expectedHash.length || !crypto.timingSafeEqual(actualHash, expectedHash)) {
    challenge.attempts += 1;
    if (challenge.attempts >= 5) await EmailCode.deleteOne({ _id: challenge._id });
    else await challenge.save();
    return res.status(400).json({
      error: challenge.attempts >= 5
        ? 'Too many incorrect attempts. Request a new code.'
        : 'Incorrect verification code'
    });
  }

  const user = await User.findOne({ _id: challenge.user, email, isActive: true });
  await EmailCode.deleteOne({ _id: challenge._id });
  if (!user) throw notFound('Account not found');
  if (purpose === 'signup') {
    user.isEmailVerified = true;
    await user.save();
  }
  send(res, { token: createToken(user), user });
}));

router.get('/auth/me', authenticate, (req, res) => send(res, { user: req.user }));

router.get('/notifications/mine', authenticate, asyncRoute(async (req, res) => {
  const [items, unreadCount] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({ user: req.user._id, readAt: null })
  ]);
  send(res, { items, unreadCount });
}));

router.patch('/notifications/read-all', authenticate, asyncRoute(async (req, res) => {
  const result = await Notification.updateMany(
    { user: req.user._id, readAt: null },
    { $set: { readAt: new Date() } }
  );
  send(res, { modified: result.modifiedCount });
}));

router.patch('/notifications/:id/read', authenticate, asyncRoute(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id, readAt: null },
    { $set: { readAt: new Date() } },
    { new: true }
  ) || await Notification.findOne({ _id: req.params.id, user: req.user._id });
  if (!notification) throw notFound('Notification not found');
  send(res, notification);
}));

router.post('/announcements', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const title = String(req.body.title || '').trim();
  const message = String(req.body.message || '').trim();
  if (title.length < 3 || title.length > 120)
    return res.status(400).json({ error: 'Announcement title must be 3-120 characters' });
  if (message.length < 3 || message.length > 1000)
    return res.status(400).json({ error: 'Announcement must be 3-1000 characters' });

  const students = await User.find({ role: 'student', isActive: true }).select('_id name email isEmailVerified');
  if (!students.length) return send(res, { recipients: 0, emailsQueued: 0 });

  const announcementId = new mongoose.Types.ObjectId().toString();
  await Notification.insertMany(students.map(student => ({
    user: student._id,
    type: 'announcement',
    title,
    message,
    dedupeKey: `announcement:${announcementId}`
  })));

  const emailRecipients = isConfigured()
    ? students.filter(student => student.email && student.isEmailVerified)
    : [];
  if (emailRecipients.length) {
    setImmediate(async () => {
      for (const student of emailRecipients) {
        try {
          await sendHostelEmail({
            to: student.email,
            subject: `Jinnah Hostel announcement: ${title}`,
            text: `${title}\n\n${message}`,
            html: `<h2>${title.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))}</h2><p>${message.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])).replace(/\n/g, '<br>')}</p>`
          });
        } catch (error) {
          console.error(`Announcement email failed for user ${student._id}:`, error.message);
        }
      }
    });
  }
  send(res, {
    recipients: students.length,
    emailsQueued: emailRecipients.length,
    emailConfigured: isConfigured()
  }, 201);
}));

router.get('/hostel', asyncRoute(async (req, res) => {
  send(res, await Hostel.findOne().sort({ createdAt: 1 }));
}));

router.get('/hostel/payment-accounts', asyncRoute(async (req, res) => {
  const hostel = await Hostel.findOne().select('paymentAccounts paymentInstructions');
  send(res, hostel ? {
    paymentAccounts: hostel.paymentAccounts,
    paymentInstructions: hostel.paymentInstructions
  } : { paymentAccounts: {}, paymentInstructions: '' });
}));

router.patch('/hostel', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const hostel = await Hostel.findOneAndUpdate({}, { $set: req.body }, {
    new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true
  });
  send(res, hostel);
}));

router.patch('/hostel/payment-accounts', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const channels = ['easypaisa', 'jazzcash', 'bank'];
  const paymentAccounts = {};
  for (const channel of channels) {
    const input = req.body.paymentAccounts && req.body.paymentAccounts[channel] || {};
    paymentAccounts[channel] = { enabled: input.enabled === true };
    for (const field of channel === 'bank'
      ? ['bankName', 'accountTitle', 'accountNumber', 'iban']
      : ['accountTitle', 'accountNumber']) {
      if (input[field] !== undefined) paymentAccounts[channel][field] = String(input[field]).trim();
    }
    if (paymentAccounts[channel].enabled) {
      const required = channel === 'bank'
        ? ['bankName', 'accountTitle', 'accountNumber']
        : ['accountTitle', 'accountNumber'];
      if (required.some(field => !paymentAccounts[channel][field]))
        return res.status(400).json({ error: `Enter all required ${channel} account details before enabling it` });
    }
  }
  const paymentInstructions = String(req.body.paymentInstructions || '').trim();
  const hostel = await Hostel.findOneAndUpdate({}, {
    $set: { paymentAccounts, paymentInstructions }
  }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true });
  send(res, { paymentAccounts: hostel.paymentAccounts, paymentInstructions: hostel.paymentInstructions });
}));

router.get('/rooms', asyncRoute(async (req, res) => {
  const filter = {};
  if (req.query.floor !== undefined) filter.floor = Number(req.query.floor);
  let rooms = await Room.find(filter).sort({ floor: 1, label: 1 });
  if (req.query.available === 'true') rooms = rooms.filter(room => room.availableSeats > 0);
  if (req.query.minBeds !== undefined) {
    const minBeds = Number(req.query.minBeds);
    if (!Number.isInteger(minBeds) || minBeds < 1 || minBeds > 3)
      return res.status(400).json({ error: 'minBeds must be between 1 and 3' });
    rooms = rooms.filter(room => room.availableSeats >= minBeds);
  }
  send(res, rooms.map(roomAvailability));
}));

router.get('/rooms/:label', asyncRoute(async (req, res) => {
  const room = await Room.findOne({ label: req.params.label.toUpperCase() });
  if (!room) throw notFound('Room not found');
  send(res, roomAvailability(room));
}));

router.patch('/rooms/:label/beds/:bed', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  if (!['available', 'maintenance'].includes(req.body.status))
    return res.status(400).json({ error: 'Bed status must be available or maintenance' });
  const room = await Room.findOne({ label: req.params.label.toUpperCase() });
  if (!room) throw notFound('Room not found');
  const bed = room.beds.find(item => item.label === req.params.bed.toUpperCase());
  if (!bed) throw notFound('Bed not found');
  if (bed.status === 'booked') throw conflict('A booked bed cannot be changed');
  bed.status = req.body.status;
  await room.save();
  send(res, room);
}));

router.post('/bookings', authenticate, parseBookingUploads, asyncRoute(async (req, res) => {
  const uploadedFiles = requestFiles(req.files);
  let room;
  let booking;
  let bookingId;
  let bedClaimed = false;
  try {
    const body = req.body || {};
    const student = body.student && typeof body.student === 'object'
      ? body.student
      : {
          name: body.studentName,
          cnicOrId: body.studentCnicOrId,
          phone: body.studentPhone,
          university: body.studentUniversity
        };
    const uploads = await describeBookingFiles(req.files);
    room = await Room.findOne({ label: String(body.roomLabel || '').toUpperCase() });
    if (!room) throw notFound('Room not found');
    const bedName = String(body.bed || '').toUpperCase();
    const bed = room.beds.find(item => item.label === bedName);
    if (!bed) throw Object.assign(new Error('Choose a valid bed (A, B or C)'), { status: 400 });
    if (bed.status !== 'available') throw conflict('This bed is no longer available');

    bookingId = new mongoose.Types.ObjectId();
    const claimed = await Room.findOneAndUpdate({
      _id: room._id,
      beds: { $elemMatch: { label: bedName, status: 'available' } }
    }, {
      $set: {
        'beds.$.status': 'booked',
        'beds.$.occupant': req.user._id,
        'beds.$.booking': bookingId
      }
    }, { new: true });
    if (!claimed) throw conflict('This bed was just booked. Please choose another one.');
    bedClaimed = true;

    const hostel = await Hostel.findOne();
    booking = await Booking.create({
      _id: bookingId,
      user: req.user._id,
      room: room._id,
      roomLabel: room.label,
      bed: bedName,
      student: {
        name: student.name || req.user.name,
        cnicOrId: student.cnicOrId || req.user.cnic || req.user.studentId,
        phone: student.phone || req.user.phone,
        university: student.university || req.user.university,
        department: student.department || req.user.department,
        semester: student.semester || req.user.semester,
        profilePhoto: uploads.profilePhoto
      },
      attachments: uploads.attachments,
      rentPerMonth: room.rentPerSeat,
      securityDeposit: hostel ? hostel.securityDeposit : 0,
      startDate: body.startDate,
      endDate: body.endDate,
      notes: body.notes
    });
    const now = new Date();
    const dueDate = new Date(now.getTime() + 48 * 60 * 60_000);
    const invoice = await Payment.create({
      booking: booking._id,
      user: req.user._id,
      month: now.toISOString().slice(0, 7),
      amount: booking.rentPerMonth,
      dueDate,
      note: `Initial rent invoice for booking ${booking.bookingRef}`
    });
    return send(res, { booking, invoice }, 201);
  } catch (error) {
    try {
      if (booking) {
        await Payment.deleteMany({ booking: booking._id });
        await Booking.deleteOne({ _id: booking._id });
      }
      if (bedClaimed) {
        await Room.updateOne(
          { _id: room._id, 'beds.booking': bookingId },
          { $set: { 'beds.$.status': 'available', 'beds.$.occupant': null, 'beds.$.booking': null } }
        );
      }
    } catch (cleanupError) {
      console.error('Booking rollback failed:', cleanupError);
    }
    try {
      await deleteUploadedFiles(uploadedFiles);
    } catch (cleanupError) {
      console.error('Booking upload cleanup failed:', cleanupError);
    }
    if (error.code === 11000) throw conflict('You or another student already has an active booking for this bed');
    throw error;
  }
}));

router.get('/bookings/mine', authenticate, asyncRoute(async (req, res) => {
  send(res, await Booking.find({ user: req.user._id }).sort({ createdAt: -1 }).populate('room', 'floor'));
}));

router.get('/bookings', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  send(res, await Booking.find(filter).sort({ createdAt: -1 }).populate('user', 'name phone'));
}));

router.get('/bookings/:ref', authenticate, asyncRoute(async (req, res) => {
  const booking = await Booking.findOne({ bookingRef: req.params.ref.toUpperCase() }).populate('room', 'floor');
  if (!booking) throw notFound('Booking not found');
  if (req.user.role !== 'admin' && !booking.user.equals(req.user._id))
    return res.status(403).json({ error: 'You cannot view this booking' });
  send(res, booking);
}));

router.get('/bookings/:ref/uploads/:fileId', authenticate, asyncRoute(async (req, res, next) => {
  const fileId = String(req.params.fileId).toLowerCase();
  const filePath = storedUploadPath(fileId);
  if (!filePath) throw notFound('Upload not found');
  const filter = { bookingRef: req.params.ref.toUpperCase() };
  if (req.user.role !== 'admin') filter.user = req.user._id;
  const booking = await Booking.findOne(filter);
  if (!booking) throw notFound('Upload not found');
  const files = [booking.student.profilePhoto, ...booking.attachments].filter(Boolean);
  const file = files.find(item => item.fileId === fileId);
  if (!file) throw notFound('Upload not found');
  try {
    await fs.promises.access(filePath, fs.constants.R_OK);
  } catch (error) {
    if (error.code === 'ENOENT') throw notFound('Upload not found');
    throw error;
  }
  const safeName = file.originalName.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120) || 'booking-upload';
  return res.sendFile(filePath, {
    headers: {
      'Content-Type': file.contentType,
      'Content-Disposition': `${file.kind === 'profile' ? 'inline' : 'attachment'}; filename="${safeName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store'
    }
  }, error => {
    if (error) next(error);
  });
}));

router.patch('/bookings/:ref/status', authenticate, asyncRoute(async (req, res) => {
  const booking = await Booking.findOne({ bookingRef: req.params.ref.toUpperCase() });
  if (!booking) throw notFound('Booking not found');
  const status = req.body.status;
  const allowed = req.user.role === 'admin'
    ? ['confirmed', 'checked_in', 'cancelled', 'completed']
    : ['cancelled'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid booking status' });
  if (req.user.role !== 'admin' && (!booking.user.equals(req.user._id) || booking.status !== 'pending'))
    return res.status(403).json({ error: 'Only your pending booking can be cancelled' });
  if (['cancelled', 'completed'].includes(status) && ACTIVE_BOOKING.includes(booking.status)) {
    await Room.updateOne(
      { _id: booking.room, 'beds.booking': booking._id },
      { $set: { 'beds.$.status': 'available', 'beds.$.occupant': null, 'beds.$.booking': null } }
    );
  }
  booking.status = status;
  if (status === 'cancelled') booking.cancelledAt = new Date();
  await booking.save();
  send(res, booking);
}));

router.get('/admin/students', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const students = await User.find({ role: 'student' })
    .select('name phone cnic email university department semester isActive')
    .sort({ name: 1 });
  const bookings = students.length
    ? await Booking.find({ user: { $in: students.map(student => student._id) }, status: { $in: ACTIVE_BOOKING } })
      .select('user bookingRef roomLabel bed status')
    : [];
  const activeByUser = new Map(bookings.map(booking => [String(booking.user), booking]));
  send(res, students.map(student => ({
    ...student.toJSON(),
    activeBooking: activeByUser.get(String(student._id)) || null
  })));
}));

router.post('/admin/students', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const body = req.body || {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const cnic = typeof body.cnic === 'string' ? body.cnic.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const university = typeof body.university === 'string' ? body.university.trim() : '';
  const department = typeof body.department === 'string' ? body.department.trim() : '';
  const semester = Number(body.semester);
  const roomLabel = typeof body.roomLabel === 'string' ? body.roomLabel.trim().toUpperCase() : '';
  const bedLabel = typeof body.bed === 'string' ? body.bed.trim().toUpperCase() : '';
  if (!name || !phone || !cnic || !university || !department || !Number.isInteger(semester) || semester < 1 || semester > 12)
    return res.status(400).json({ error: 'Enter the student name, phone, CNIC, university, department, and a valid semester (1-12)' });
  if (!roomLabel || !['A', 'B', 'C'].includes(bedLabel))
    return res.status(400).json({ error: 'Choose an available room and bed' });

  const session = await mongoose.startSession();
  let created;
  try {
    await session.withTransaction(async () => {
      const room = await Room.findOne({ label: roomLabel }).session(session);
      if (!room) throw notFound('Room not found');
      const bed = room.beds.find(item => item.label === bedLabel);
      if (!bed || bed.status !== 'available') throw conflict('That bed is no longer available');
      const hostel = await Hostel.findOne().session(session);
      const temporaryPassword = `JH!1${crypto.randomBytes(16).toString('hex')}`;
      const [student] = await User.create([{
        name,
        phone,
        cnic,
        ...(email ? { email } : {}),
        university,
        department,
        semester,
        password: temporaryPassword,
        role: 'student'
      }], { session });
      const bookingId = new mongoose.Types.ObjectId();
      const claim = await Room.updateOne({
        _id: room._id,
        beds: { $elemMatch: { label: bedLabel, status: 'available' } }
      }, {
        $set: {
          'beds.$.status': 'booked',
          'beds.$.occupant': student._id,
          'beds.$.booking': bookingId
        }
      }, { session });
      if (claim.modifiedCount !== 1) throw conflict('That bed was just taken. Choose another available bed.');

      const [booking] = await Booking.create([{
        _id: bookingId,
        user: student._id,
        room: room._id,
        roomLabel,
        bed: bedLabel,
        student: {
          name,
          cnicOrId: student.cnic,
          phone,
          university,
          department,
          semester
        },
        rentPerMonth: room.rentPerSeat,
        securityDeposit: hostel ? hostel.securityDeposit : 0,
        status: 'checked_in'
      }], { session });
      const now = new Date();
      const [invoice] = await Payment.create([{
        booking: booking._id,
        user: student._id,
        month: now.toISOString().slice(0, 7),
        amount: booking.rentPerMonth,
        dueDate: new Date(now.getTime() + 48 * 60 * 60_000),
        note: `Initial rent invoice for booking ${booking.bookingRef}`
      }], { session });
      created = { student, booking, invoice, temporaryPassword };
    });
  } finally {
    await session.endSession();
  }
  send(res, created, 201);
}));

router.patch('/admin/students/:id/status', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  if (typeof req.body.active !== 'boolean')
    return res.status(400).json({ error: 'Student active status must be true or false' });
  const session = await mongoose.startSession();
  let student;
  try {
    await session.withTransaction(async () => {
      student = await User.findById(req.params.id).session(session);
      if (!student || student.role !== 'student') throw notFound('Student not found');
      if (student.isActive === req.body.active) return;
      if (!req.body.active) {
        const bookings = await Booking.find({
          user: student._id,
          status: { $in: ACTIVE_BOOKING }
        }).session(session);
        for (const booking of bookings) {
          const released = await Room.updateOne({
            _id: booking.room,
            'beds.booking': booking._id
          }, {
            $set: {
              'beds.$.status': 'available',
              'beds.$.occupant': null,
              'beds.$.booking': null
            }
          }, { session });
          if (released.modifiedCount !== 1)
            throw conflict(`Could not safely release Room ${booking.roomLabel} Bed ${booking.bed}`);
          booking.status = 'cancelled';
          booking.cancelledAt = new Date();
          await booking.save({ session });
        }
      }
      student.isActive = req.body.active;
      await student.save({ session });
    });
  } finally {
    await session.endSession();
  }
  send(res, student);
}));

router.get('/payments/mine', authenticate, asyncRoute(async (req, res) => {
  send(res, await Payment.find({ user: req.user._id }).sort({ month: -1 })
    .populate('booking', 'bookingRef roomLabel bed'));
}));

router.get('/payments', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.month) filter.month = req.query.month;
  send(res, await Payment.find(filter).sort({ month: -1 })
    .populate('user', 'name phone')
    .populate('booking', 'bookingRef roomLabel bed'));
}));

router.post('/payments', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const booking = await Booking.findOne({ bookingRef: String(req.body.bookingRef || '').toUpperCase() });
  if (!booking) throw notFound('Booking not found');
  if (!ACTIVE_BOOKING.includes(booking.status)) throw conflict('Cannot invoice an inactive booking');
  const payment = await Payment.create({
    booking: booking._id,
    user: booking.user,
    month: req.body.month,
    amount: req.body.amount === undefined ? booking.rentPerMonth : req.body.amount,
    method: req.body.method,
    dueDate: req.body.dueDate,
    note: req.body.note
  });
  send(res, await payment.populate([
    { path: 'user', select: 'name phone' },
    { path: 'booking', select: 'bookingRef roomLabel bed' }
  ]), 201);
}));

router.patch('/payments/:id/status', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const status = req.body.status;
  if (!['pending', 'awaiting_verification', 'paid', 'overdue'].includes(status))
    return res.status(400).json({ error: 'Invalid payment status' });
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw notFound('Payment not found');
  payment.status = status;
  if (status === 'paid') payment.receivedBy = req.user._id;
  await payment.save();
  send(res, payment);
}));

router.post('/payments/:id/submit', authenticate, asyncRoute(async (req, res) => {
  const payment = await Payment.findOne({ _id: req.params.id, user: req.user._id });
  if (!payment) throw notFound('Invoice not found');
  if (!['pending', 'overdue'].includes(payment.status))
    throw conflict('This invoice cannot accept another payment submission');
  const method = req.body.method;
  const transactionRef = String(req.body.transactionRef || '').trim();
  if (!['easypaisa', 'jazzcash', 'bank_transfer'].includes(method))
    return res.status(400).json({ error: 'Choose a supported transfer method' });
  if (transactionRef.length < 4 || transactionRef.length > 100)
    return res.status(400).json({ error: 'Enter a valid payment transaction/reference number' });
  const hostel = await Hostel.findOne().select('paymentAccounts');
  const accountKey = method === 'bank_transfer' ? 'bank' : method;
  if (!hostel || !hostel.paymentAccounts[accountKey] || !hostel.paymentAccounts[accountKey].enabled)
    return res.status(400).json({ error: 'This payment method is not currently available' });
  payment.method = method;
  payment.transactionRef = transactionRef;
  payment.submittedAt = new Date();
  payment.status = 'awaiting_verification';
  await payment.save();
  send(res, payment);
}));

router.post('/complaints', authenticate, asyncRoute(async (req, res) => {
  const activeBooking = await Booking.findOne({
    user: req.user._id, status: { $in: ACTIVE_BOOKING }
  }).sort({ createdAt: -1 });
  const roomLabel = String(req.body.roomLabel || (activeBooking && activeBooking.roomLabel) || '').trim().toUpperCase();
  if (!roomLabel) return res.status(400).json({ error: 'Choose the room related to this complaint' });
  const room = await Room.findOne({ label: roomLabel }).select('label');
  if (!room) return res.status(400).json({ error: 'Choose a valid hostel room' });
  const complaint = await Complaint.create({
    user: req.user._id,
    studentName: req.user.name,
    phone: req.user.phone,
    roomLabel: room.label,
    category: req.body.category,
    description: req.body.description,
    priority: req.body.priority
  });
  send(res, complaint, 201);
}));

router.get('/complaints/mine', authenticate, asyncRoute(async (req, res) => {
  send(res, await Complaint.find({ user: req.user._id }).sort({ createdAt: -1 }));
}));

router.get('/complaints/track/:ticketId', asyncRoute(async (req, res) => {
  const complaint = await Complaint.findOne({ ticketId: req.params.ticketId.toUpperCase() })
    .select('ticketId category status createdAt resolvedAt');
  if (!complaint) throw notFound('Complaint ticket not found');
  send(res, complaint);
}));

router.get('/complaints', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  send(res, await Complaint.find(filter).sort({ createdAt: -1 }));
}));

router.patch('/complaints/:ticketId/status', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const complaint = await Complaint.findOne({ ticketId: req.params.ticketId.toUpperCase() });
  if (!complaint) throw notFound('Complaint ticket not found');
  complaint.status = req.body.status;
  if (req.body.adminNote !== undefined) complaint.adminNote = req.body.adminNote;
  await complaint.save();
  send(res, complaint);
}));

router.get('/facilities', asyncRoute(async (req, res) => {
  send(res, await Facility.find({ isActive: true }).sort({ order: 1, name: 1 }));
}));

router.post('/facilities', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  send(res, await Facility.create(req.body), 201);
}));

router.patch('/facilities/:id', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const facility = await Facility.findByIdAndUpdate(req.params.id, { $set: req.body }, {
    new: true, runValidators: true
  });
  if (!facility) throw notFound('Facility not found');
  send(res, facility);
}));

router.delete('/facilities/:id', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const facility = await Facility.findByIdAndDelete(req.params.id);
  if (!facility) throw notFound('Facility not found');
  res.status(204).end();
}));

router.get('/reviews', asyncRoute(async (req, res) => {
  send(res, await Review.find({ approved: true }).sort({ createdAt: -1 }).populate('user', 'name university'));
}));

router.post('/reviews', authenticate, asyncRoute(async (req, res) => {
  send(res, await Review.create({ user: req.user._id, rating: req.body.rating, comment: req.body.comment }), 201);
}));

router.patch('/reviews/:id/approval', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  if (typeof req.body.approved !== 'boolean')
    return res.status(400).json({ error: 'approved must be true or false' });
  const review = await Review.findByIdAndUpdate(req.params.id, { approved: req.body.approved }, {
    new: true, runValidators: true
  });
  if (!review) throw notFound('Review not found');
  send(res, review);
}));

router.get('/admin/summary', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const [rooms, bookings, openComplaints, paidThisMonth] = await Promise.all([
    Room.find().select('beds'),
    Booking.find({ status: { $in: ACTIVE_BOOKING } }).select('rentPerMonth'),
    Complaint.countDocuments({ status: { $ne: 'Resolved' } }),
    Payment.aggregate([
      { $match: { status: 'paid', month: new Date().toISOString().slice(0, 7) } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ])
  ]);
  const totalBeds = rooms.reduce((sum, room) => sum + room.beds.length, 0);
  const occupiedBeds = rooms.reduce((sum, room) => sum + room.beds.filter(bed => bed.status === 'booked').length, 0);
  send(res, {
    totalRooms: rooms.length,
    totalBeds,
    occupiedBeds,
    availableBeds: totalBeds - occupiedBeds,
    occupancyPercent: totalBeds ? Math.round(occupiedBeds / totalBeds * 100) : 0,
    openComplaints,
    paidThisMonth: paidThisMonth[0] ? paidThisMonth[0].total : 0,
    activeBookings: bookings.length
  });
}));

module.exports = router;
