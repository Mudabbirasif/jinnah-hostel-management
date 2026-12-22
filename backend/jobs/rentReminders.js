const cron = require('node-cron');
const { Booking, Payment, User } = require('../models');
const { createNotification } = require('../services/notifications');
const { isConfigured, sendHostelEmail } = require('../utils/email');

const ACTIVE_BOOKING = ['pending', 'confirmed', 'checked_in'];
const KARACHI_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Karachi',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

function getLocalDateParts(date) {
  const parts = Object.fromEntries(KARACHI_DATE.formatToParts(date)
    .filter(part => part.type !== 'literal')
    .map(part => [part.type, Number(part.value)]));
  return parts;
}

function getLastMonthlyAnniversary(startDate, today = new Date()) {
  const start = getLocalDateParts(startDate);
  const current = getLocalDateParts(today);
  const startMonth = start.year * 12 + start.month - 1;
  const currentMonth = current.year * 12 + current.month - 1;
  const daysInMonth = (monthIndex) => {
    const year = Math.floor(monthIndex / 12);
    const month = monthIndex % 12 + 1;
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  };
  let anniversaryMonth = currentMonth;
  let anniversaryDay = Math.min(start.day, daysInMonth(anniversaryMonth));
  if (current.day < anniversaryDay) {
    anniversaryMonth -= 1;
    anniversaryDay = Math.min(start.day, daysInMonth(anniversaryMonth));
  }
  if (anniversaryMonth <= startMonth) return null;

  const year = Math.floor(anniversaryMonth / 12);
  const month = anniversaryMonth % 12 + 1;
  return {
    month: `${year}-${String(month).padStart(2, '0')}`,
    day: anniversaryDay
  };
}

async function sendReminderEmail(user, booking, payment) {
  if (!isConfigured() || !user.email || !user.isEmailVerified) return;
  await sendHostelEmail({
    to: user.email,
    subject: `Jinnah Hostel rent due · ${payment.month}`,
    text: `Assalam-o-Alaikum ${user.name}, your monthly hostel rent for room ${booking.roomLabel}, bed ${booking.bed}, is PKR ${payment.amount}. Invoice: ${payment.receiptNo}. Please open the hostel website to view payment details.`,
    html: `<p>Assalam-o-Alaikum ${user.name},</p><p>Your monthly hostel rent for <b>Room ${booking.roomLabel}, Bed ${booking.bed}</b> is now due.</p><p>Amount: <b>PKR ${Number(payment.amount).toLocaleString()}</b><br>Invoice: <b>${payment.receiptNo}</b><br>Billing month: <b>${payment.month}</b></p><p>Open the Jinnah Hostel website to view the payment QR and submit your transfer reference.</p>`
  });
}

async function runRentReminders(now = new Date()) {
  const bookings = await Booking.find({ status: { $in: ACTIVE_BOOKING } })
    .select('user roomLabel bed startDate rentPerMonth bookingRef')
    .populate({ path: 'user', select: 'name email isEmailVerified isActive', match: { isActive: true, role: 'student' } });
  let created = 0;
  for (const booking of bookings) {
    const user = booking.user;
    if (!user) continue;
    const anniversary = getLastMonthlyAnniversary(booking.startDate, now);
    if (!anniversary) continue;

    const payment = await Payment.findOneAndUpdate(
      { booking: booking._id, month: anniversary.month },
      {
        $setOnInsert: {
          booking: booking._id,
          user: user._id,
          month: anniversary.month,
          amount: booking.rentPerMonth,
          dueDate: now,
          note: `Monthly rent invoice for booking ${booking.bookingRef}`
        }
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    if (payment.status === 'paid') continue;

    const notification = await createNotification({
      user: user._id,
      type: 'rent_due',
      title: 'Monthly hostel rent is due',
      message: `PKR ${Number(payment.amount).toLocaleString()} is due for Room ${booking.roomLabel}, Bed ${booking.bed} (${anniversary.month}). Invoice ${payment.receiptNo}.`,
      link: '#myAccount',
      dedupeKey: `rent:${booking._id}:${anniversary.month}`
    });
    if (notification.created) {
      created += 1;
      try {
        await sendReminderEmail(user, booking, payment);
      } catch (error) {
        console.error(`Rent reminder email failed for user ${user._id}:`, error.message);
      }
    }
  }
  return created;
}

function startRentReminderJob() {
  const task = cron.schedule('0 9 * * *', () => {
    runRentReminders().catch(error => console.error('Rent reminder job failed:', error));
  }, { timezone: 'Asia/Karachi' });
  runRentReminders().catch(error => console.error('Initial rent reminder check failed:', error));
  return task;
}

module.exports = { getLastMonthlyAnniversary, runRentReminders, startRentReminderJob };
