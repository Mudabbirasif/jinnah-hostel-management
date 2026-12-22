/* config/db.js - MongoDB connection helper */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');

async function connectDB(uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/jinnah_hostel') {
  await mongoose.connect(uri);
  console.log('MongoDB connected:', mongoose.connection.name);
}
module.exports = connectDB;
