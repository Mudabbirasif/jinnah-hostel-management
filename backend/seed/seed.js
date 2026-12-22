/* seed/seed.js - fills an empty database: hostel settings, admin user, 60 rooms, facilities.
   Run:  npm run seed   (needs MongoDB running and .env with MONGO_URI) */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { Hostel, User, Room, Facility } = require('../models');

(async () => {
  await connectDB();

  const activeAdminExists = await User.exists({ role: 'admin', isActive: true });
  const adminName = String(process.env.ADMIN_NAME || 'Hostel Admin').trim();
  const adminPhone = String(process.env.ADMIN_PHONE || '').trim();
  const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  if (!activeAdminExists && (!adminPhone || !adminPassword))
    throw new Error('No active admin account. Set ADMIN_PHONE and a strong ADMIN_PASSWORD in backend/.env before seeding.');

  await Hostel.findOneAndUpdate({}, {
    $set: {
      name: 'Jinnah Hostel', city: 'Sahiwal',
      contact: { whatsapp: '923001234567' },
      rentPerSeat: 5000
    },
    $unset: { location: 1 }
  }, { upsert: true, new: true, setDefaultsOnInsert: true });

  if (!activeAdminExists) {
    await User.create({
      name: adminName,
      phone: adminPhone,
      ...(adminEmail ? { email: adminEmail } : {}),
      isEmailVerified: Boolean(adminEmail),
      password: adminPassword,
      role: 'admin'
    });
    console.log('Admin user created');
  }

  if ((await Room.countDocuments()) === 0) {
    await Room.insertMany(Room.buildAll(5000));
    console.log('60 rooms created');
  }

  const facilities = [
    ['Gym', '🏋️', 'In-house gym for daily workouts'],
    ['Indoor Cricket', '🏏', 'Play after class, all weather'],
    ['Mess', '🍽️', 'Fresh meals three times a day'],
    ['CCTV Cameras', '📹', '24/7 camera coverage'],
    ['Security Guard', '💂', 'Guards on duty day and night']
  ];
  for (const [i, [name, icon, description]] of facilities.entries())
    await Facility.findOneAndUpdate({ name }, { name, icon, description, order: i }, { upsert: true });

  console.log('Seed complete');
  await mongoose.disconnect();
})().catch(e => { console.error(e); process.exit(1); });
