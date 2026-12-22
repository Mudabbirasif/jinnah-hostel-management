/* models/Facility.js
   Hostel facilities shown on the website: Gym, Indoor Cricket, Mess, CCTV, Security Guard. */
const { Schema, model } = require('mongoose');

const facilitySchema = new Schema({
  name:        { type: String, required: true, unique: true, trim: true },
  icon:        { type: String, default: '🏠' },
  description: { type: String, trim: true },
  timings:     { type: String, trim: true },          // e.g. "6 AM - 11 PM"
  isActive:    { type: Boolean, default: true },
  order:       { type: Number, default: 0 }           // display order
}, { timestamps: true });

module.exports = model('Facility', facilitySchema);
