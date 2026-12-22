require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { startRentReminderJob } = require('./jobs/rentReminders');

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required; set it in backend/.env');

const app = express();
const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map(origin => origin.trim())
  : ['http://localhost:4000', 'http://127.0.0.1:4000', 'http://localhost:3000', 'http://127.0.0.1:3000'];

app.disable('x-powered-by');
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', require('./routes/api'));
app.use(express.static(path.join(__dirname, '..', 'frontend')));
app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.name === 'ValidationError')
    return res.status(400).json({ error: error.message });
  if (error.name === 'CastError')
    return res.status(400).json({ error: 'Invalid identifier or value' });
  if (error.code === 11000) {
    if (error.keyPattern && error.keyPattern.cnic)
      return res.status(409).json({ error: 'An account already exists with this CNIC. Please log in instead.' });
    if (error.keyPattern && error.keyPattern.phone)
      return res.status(409).json({ error: 'An account already exists with this phone number. Please log in instead.' });
    return res.status(409).json({ error: 'A record with that value already exists' });
  }
  if (error.status)
    return res.status(error.status).json({ error: error.message });
  console.error(error);
  res.status(500).json({ error: 'Internal server error' });
});

const port = Number(process.env.PORT) || 4000;
connectDB().then(() => {
  startRentReminderJob();
  app.listen(port, () => console.log(`Jinnah Hostel API listening on port ${port}`));
}).catch(error => {
  console.error('Unable to start Jinnah Hostel API:', error.message);
  process.exitCode = 1;
});

module.exports = app;
