/* models/Hostel.js
   Single document holding hostel-wide settings (name, rent, contact, map location).
   Keeps values such as rent and WhatsApp number out of the code. */
const { Schema, model } = require('mongoose');

const hostelSchema = new Schema({
  name:          { type: String, required: true, trim: true, default: 'Jinnah Hostel' },
  address:       { type: String, trim: true },
  city:          { type: String, trim: true, default: 'Sahiwal' },
  location: {                                   // used by the Google Map section
    lat: { type: Number, min: -90,  max: 90 },
    lng: { type: Number, min: -180, max: 180 }
  },
  contact: {
    phone:    { type: String, trim: true },
    whatsapp: { type: String, trim: true },     // e.g. 923001234567
    email:    { type: String, trim: true, lowercase: true }
  },
  paymentAccounts: {
    easypaisa: {
      enabled: { type: Boolean, default: false },
      accountTitle: { type: String, trim: true, maxlength: 100 },
      accountNumber: { type: String, trim: true, maxlength: 40 }
    },
    jazzcash: {
      enabled: { type: Boolean, default: false },
      accountTitle: { type: String, trim: true, maxlength: 100 },
      accountNumber: { type: String, trim: true, maxlength: 40 }
    },
    bank: {
      enabled: { type: Boolean, default: false },
      bankName: { type: String, trim: true, maxlength: 100 },
      accountTitle: { type: String, trim: true, maxlength: 100 },
      accountNumber: { type: String, trim: true, maxlength: 40 },
      iban: { type: String, trim: true, maxlength: 34 }
    }
  },
  paymentInstructions: { type: String, trim: true, maxlength: 500 },
  totalRooms:      { type: Number, default: 60, min: 1 },
  bedsPerRoom:     { type: Number, default: 3,  min: 1 },
  rentPerSeat:     { type: Number, default: 5000, min: 0 },   // per month
  securityDeposit: { type: Number, default: 0, min: 0 },
  currency:        { type: String, default: 'PKR' },
  rules:           [{ type: String, trim: true }]
}, { timestamps: true });

hostelSchema.virtual('totalSeats').get(function () { return this.totalRooms * this.bedsPerRoom; });
hostelSchema.set('toJSON', { virtuals: true });

module.exports = model('Hostel', hostelSchema);
