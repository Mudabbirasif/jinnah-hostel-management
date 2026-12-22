const { Schema, model } = require('mongoose');

const emailCodeSchema = new Schema({
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  purpose: { type: String, enum: ['signup', 'login'], required: true },
  codeHash: { type: String, required: true, select: false },
  expiresAt: { type: Date, required: true, expires: 0 },
  attempts: { type: Number, default: 0, min: 0, max: 5 }
}, { timestamps: true });

emailCodeSchema.index({ email: 1, purpose: 1 }, { unique: true });

module.exports = model('EmailCode', emailCodeSchema);
