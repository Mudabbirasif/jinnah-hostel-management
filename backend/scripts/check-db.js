const mongoose = require('mongoose');
const connectDB = require('../config/db');

(async () => {
  try {
    await connectDB();
    console.log('MongoDB connection test passed.');
  } catch (error) {
    console.error('MongoDB connection test failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
