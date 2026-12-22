/* models/Payment.js
   Monthly rent record for a booking (PKR 5,000 per seat per month). */
const { Schema, model } = require('mongoose');
const generateId = require('../utils/generateId');

const paymentSchema = new Schema({
  receiptNo: { type: String, unique: true, default: () => generateId('RC') },
  booking:   { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
  user:      { type: Schema.Types.ObjectId, ref: 'User',    required: true },
  month:     { type: String, required: true, match: [/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM'] },
  amount:    { type: Number, required: true, min: 0 },
  method:    { type: String, enum: ['cash', 'bank_transfer', 'jazzcash', 'easypaisa', 'card'], default: 'cash' },
  status:    { type: String, enum: ['pending', 'awaiting_verification', 'paid', 'overdue'], default: 'pending' },
  dueDate:   { type: Date },
  paidAt:    { type: Date },
  receivedBy:{ type: Schema.Types.ObjectId, ref: 'User' },                // admin who collected it
  transactionRef: { type: String, trim: true, maxlength: 100 },
  submittedAt: { type: Date },
  note:      { type: String, trim: true }
}, { timestamps: true });

paymentSchema.index({ booking: 1, month: 1 }, { unique: true });          // one rent record per booking per month

paymentSchema.pre('save', function (next) {
  if (this.isModified('status') && this.status === 'paid' && !this.paidAt) this.paidAt = new Date();
  if (this.status !== 'paid') {
    this.paidAt = undefined;
    this.receivedBy = undefined;
  }
  next();
});

module.exports = model('Payment', paymentSchema);
