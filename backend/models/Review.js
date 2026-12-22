/* models/Review.js
   Student reviews/testimonials. Only approved reviews appear on the site. */
const { Schema, model } = require('mongoose');

const reviewSchema = new Schema({
  user:     { type: Schema.Types.ObjectId, ref: 'User', required: true },
  rating:   { type: Number, required: true, min: 1, max: 5 },
  comment:  { type: String, required: true, trim: true, minlength: 5, maxlength: 500 },
  approved: { type: Boolean, default: false }          // admin moderation
}, { timestamps: true });

reviewSchema.index({ user: 1 }, { unique: true });     // one review per student

module.exports = model('Review', reviewSchema);
