require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { User } = require('../models');

(async () => {
  try {
    await connectDB();
    const activeAdminExists = await User.exists({ role: 'admin', isActive: true });
    if (activeAdminExists) {
      console.log('An active admin already exists; no admin credentials were changed.');
      return;
    }

    const name = String(process.env.ADMIN_NAME || 'Hostel Admin').trim();
    const phone = String(process.env.ADMIN_PHONE || '').trim();
    const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || '';
    if (!phone || !password)
      throw new Error('Set ADMIN_PHONE and a strong ADMIN_PASSWORD in backend/.env first.');
    if (await User.exists({ phone }) || (email && await User.exists({ email })))
      throw new Error('That phone or email is already in use. Choose credentials not attached to another account.');

    await User.create({
      name,
      phone,
      ...(email ? { email, isEmailVerified: true } : {}),
      password,
      role: 'admin'
    });
    console.log('Admin account created. Sign in with the configured phone/email and password.');
  } catch (error) {
    console.error('Admin setup failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
