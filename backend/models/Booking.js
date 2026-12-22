/* models/Booking.js
   A student's reservation of ONE bed in ONE room. Links User and Room. */
const { Schema, model } = require('mongoose');
const generateId = require('../utils/generateId');

const ACTIVE = ['pending', 'confirmed', 'checked_in'];
const uploadSchema = new Schema({
  fileId: { type: String, required: true, match: /^[a-f0-9]{32}$/ },
  kind: { type: String, enum: ['profile', 'attachment'], required: true },
  originalName: { type: String, required: true, maxlength: 120 },
  contentType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], required: true },
  size: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 }
}, { _id: false });

const bookingSchema = new Schema({
  bookingRef: { type: String, unique: true, default: () => generateId('BK') },
  user:       { type: Schema.Types.ObjectId, ref: 'User', required: true },
  room:       { type: Schema.Types.ObjectId, ref: 'Room', required: true },
  roomLabel:  { type: String, required: true },                         // copy of room label for quick display
  bed:        { type: String, enum: ['A', 'B', 'C'], required: true },
  /* snapshot of the details typed in the booking form */
  student: {
    name:       { type: String, required: true, trim: true },
    cnicOrId:   { type: String, required: true, trim: true },
    phone:      { type: String, required: true, trim: true },
    university: { type: String, trim: true },
    department: { type: String, trim: true },
    semester:   { type: Number, min: 1, max: 12 },
    profilePhoto: { type: uploadSchema, default: undefined }
  },
  attachments: { type: [uploadSchema], default: [] },
  rentPerMonth:    { type: Number, required: true, min: 0 },
  securityDeposit: { type: Number, default: 0, min: 0 },
  startDate:       { type: Date, default: Date.now },
  endDate:         { type: Date },
  status:          { type: String, enum: [...ACTIVE, 'cancelled', 'completed'], default: 'pending' },
  cancelledAt:     { type: Date },
  notes:           { type: String, trim: true }
}, { timestamps: true });

/* A bed can have only ONE active booking at a time (stops double booking) */
bookingSchema.index({ room: 1, bed: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ACTIVE } } });
bookingSchema.index({ user: 1, status: 1 });

bookingSchema.pre('validate', function (next) {
  if (this.endDate && this.startDate && this.endDate < this.startDate)
    return next(new Error('endDate cannot be before startDate'));
  next();
});

module.exports = model('Booking', bookingSchema);
module.exports.ACTIVE = ACTIVE;
