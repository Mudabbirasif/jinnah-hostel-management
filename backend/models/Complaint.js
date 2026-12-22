/* models/Complaint.js
   Resident issue report with a public tracking ticket ID. */
const { Schema, model } = require('mongoose');
const generateId = require('../utils/generateId');

const CATEGORIES = ['electricity', 'wifi', 'water', 'cleanliness', 'mess'];
const STATUSES   = ['Pending', 'In Progress', 'Resolved'];

const complaintSchema = new Schema({
  ticketId:    { type: String, unique: true, default: () => generateId('HM') },
  user:        { type: Schema.Types.ObjectId, ref: 'User' },               // optional link to the logged-in student
  studentName: { type: String, required: true, trim: true },
  phone:       { type: String, required: true, trim: true, match: [/^[0-9+\-\s]{10,15}$/, 'Enter a valid phone number'] },
  roomLabel:   { type: String, required: true, uppercase: true, trim: true },
  category:    { type: String, enum: CATEGORIES, required: true },
  description: { type: String, required: true, trim: true, minlength: 5, maxlength: 1000 },
  priority:    { type: String, enum: ['low', 'normal', 'high'], default: 'normal' },
  status:      { type: String, enum: STATUSES, default: 'Pending' },
  adminNote:   { type: String, trim: true },
  resolvedAt:  { type: Date },
  history: [{                                                               // audit trail of status changes
    status: { type: String, enum: STATUSES },
    by:     { type: Schema.Types.ObjectId, ref: 'User' },
    at:     { type: Date, default: Date.now },
    _id: false
  }]
}, { timestamps: true });

complaintSchema.index({ status: 1, createdAt: -1 });

complaintSchema.pre('save', function (next) {
  if (this.isNew || this.isModified('status')) {
    this.history.push({ status: this.status });
    if (this.status === 'Resolved') this.resolvedAt = new Date();
  }
  next();
});

module.exports = model('Complaint', complaintSchema);
module.exports.CATEGORIES = CATEGORIES;
