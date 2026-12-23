/* test/validate.js - checks every model's rules WITHOUT needing a database.  Run: npm test */
const assert = require('assert');
const mongoose = require('mongoose');
mongoose.set('bufferCommands', false);
const { Hostel, User, Room, Booking, Payment, Complaint, Facility, Review, Notification } = require('../models');
const { getLastMonthlyAnniversary } = require('../jobs/rentReminders');
const id = () => new mongoose.Types.ObjectId();
const ok  = (doc, name) => { const e = doc.validateSync(); assert(!e, `${name} should be valid: ${e && e.message}`); console.log('PASS valid  ', name); };
const bad = (doc, name) => { assert(doc.validateSync(), `${name} should be INVALID`); console.log('PASS invalid', name); };

ok(new Hostel({}), 'Hostel defaults');
assert.strictEqual(new Hostel({}).totalSeats, 180);

const student = new User({ name: 'Mohyudin Mudabbir', phone: '0300-1234567', password: 'StrongPass1!', cnic: '3520212345671' });
ok(student, 'User');
assert.strictEqual(student.cnic, '35202-1234567-1');
bad(new User({ name: 'Missing CNIC', phone: '0300-1111111', password: 'StrongPass1!' }), 'Student without CNIC');
bad(new User({ name: 'Bad CNIC', phone: '0300-2222222', password: 'StrongPass1!', cnic: '12345' }), 'Invalid Pakistan CNIC');
bad(new User({ name: 'Weak password', phone: '0300-3333333', password: 'weakpass1', cnic: '35202-1234567-2' }), 'Password without special character');
bad(new User({ name: 'No uppercase', phone: '0300-4444444', password: 'strongpass1!', cnic: '35202-1234567-3' }), 'Password without uppercase letter');
ok(new User({ name: 'Hostel Admin', phone: '0300-5555555', password: 'AdminPassword1!', role: 'admin' }), 'Admin without CNIC');
bad(new User({ name: 'A', phone: 'abc', password: '123' }), 'User bad data');

const rooms = Room.buildAll();
assert.strictEqual(rooms.length, 60);
assert.strictEqual(rooms[0].label, 'G01'); assert.strictEqual(rooms[59].label, '220');
const r = new Room(rooms[5]); ok(r, 'Room');
assert.strictEqual(r.beds.length, 3); assert.strictEqual(r.availableSeats, 3); assert.strictEqual(r.state, 'available');
r.bookBed('A', id(), id()); assert.strictEqual(r.state, 'partial'); assert.deepStrictEqual(r.availableBeds, ['B', 'C']);
r.bookBed('B'); r.bookBed('C'); assert.strictEqual(r.state, 'full');
assert.throws(() => r.bookBed('A'), /not available/);
r.releaseBed('A'); assert.strictEqual(r.availableSeats, 1);
bad(new Room({ label: 'X1', floor: 5 }), 'Room bad floor');
console.log('PASS room logic (60 rooms, partial/full, book/release)');

ok(new Booking({ user: id(), room: id(), roomLabel: 'G01', bed: 'A',
  student: { name: 'Ali', cnicOrId: '35202-1234567-1', phone: '0300-1234567' }, rentPerMonth: 5000 }), 'Booking');
assert(/^BK-[0-9A-F]{6}$/.test(new Booking({}).bookingRef));
bad(new Booking({ user: id(), room: id(), roomLabel: 'G01', bed: 'D', student: { name: 'Ali', cnicOrId: '1', phone: '1' }, rentPerMonth: 5000 }), 'Booking bad bed');

ok(new Payment({ booking: id(), user: id(), month: '2026-10', amount: 5000 }), 'Payment');
ok(new Payment({ booking: id(), user: id(), month: '2026-10', amount: 5000, status: 'awaiting_verification', method: 'jazzcash', transactionRef: 'TXN-12345' }), 'Payment awaiting verification');
bad(new Payment({ booking: id(), user: id(), month: '2026-13', amount: 5000 }), 'Payment bad month');

ok(new Hostel({ paymentAccounts: {
  easypaisa: { enabled: true, accountTitle: 'Jinnah Hostel', accountNumber: '03001234567' },
  jazzcash: { enabled: false },
  bank: { enabled: true, bankName: 'Example Bank', accountTitle: 'Jinnah Hostel', accountNumber: '1234567890' }
} }), 'Hostel payment accounts');

const c = new Complaint({ studentName: 'Ali', phone: '0300-1234567', roomLabel: 'g05', category: 'wifi', description: 'Wi-Fi not working' });
ok(c, 'Complaint'); assert.strictEqual(c.roomLabel, 'G05'); assert.strictEqual(c.status, 'Pending');
bad(new Complaint({ studentName: 'Ali', phone: '0300-1234567', roomLabel: 'G05', category: 'gym', description: 'x' }), 'Complaint bad category');

ok(new Facility({ name: 'Gym' }), 'Facility');
ok(new Review({ user: id(), rating: 5, comment: 'Great hostel' }), 'Review');
bad(new Review({ user: id(), rating: 9, comment: 'Great hostel' }), 'Review bad rating');
ok(new Notification({ user: id(), type: 'announcement', title: 'Water maintenance', message: 'Water will be off from 10 AM.' }), 'Notification');
assert.deepStrictEqual(
  getLastMonthlyAnniversary(new Date('2026-10-13T12:00:00Z'), new Date('2026-11-13T04:00:00Z')),
  { month: '2026-11', day: 13 }
);
assert.strictEqual(
  getLastMonthlyAnniversary(new Date('2026-11-10T12:00:00Z'), new Date('2026-11-13T04:00:00Z')),
  null
);
assert.deepStrictEqual(
  getLastMonthlyAnniversary(new Date('2026-01-31T12:00:00Z'), new Date('2026-02-28T04:00:00Z')),
  { month: '2026-02', day: 28 }
);
console.log('PASS monthly rent reminder dates (anniversary and month-end)');

async function verifyUserPasswordSaveHook() {
  const plainPassword = 'StrongPass1!';
  const user = new User({
    name: 'Hook Test Admin',
    phone: '0300-1112223',
    password: plainPassword,
    role: 'admin'
  });

  await assert.rejects(user.save(), /before initial connection/);
  assert.notStrictEqual(user.password, plainPassword, 'save hook should hash a changed password');
  assert.match(user.password, /^\$2[aby]\$/);
  console.log('PASS User password save hook without a database');
}

verifyUserPasswordSaveHook().then(() => {
  console.log('\nAll model checks passed ✔');
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
