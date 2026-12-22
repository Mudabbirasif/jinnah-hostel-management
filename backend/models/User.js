/* models/User.js
   Everyone who can log in: students (and residents) and admin staff.
   A "resident" is simply a student who has an active Booking. */
const { Schema, model } = require('mongoose');
const bcrypt = require('bcryptjs');

const PASSWORD_POLICY = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}$/;

const userSchema = new Schema({
  name:       { type: String, required: [true, 'Name is required'], trim: true, minlength: 2, maxlength: 80 },
  phone:      { type: String, required: [true, 'Phone is required'], unique: true, trim: true,
                match: [/^[0-9+\-\s]{10,15}$/, 'Enter a valid phone number'] },   // used as login ID
  email:      { type: String, trim: true, lowercase: true, sparse: true, unique: true,
                match: [/^\S+@\S+\.\S+$/, 'Enter a valid email'] },
  isEmailVerified: { type: Boolean, default: false },
  password:   {
    type: String, required: true, minlength: 8, maxlength: 72, select: false,
    match: [PASSWORD_POLICY, 'Password must be 8-72 characters and include uppercase, lowercase, a number, and a special character']
  },     // stored hashed
  role:       { type: String, enum: ['student', 'admin'], default: 'student' },
  cnic:       {
    type: String,
    required: function () { return this.role === 'student'; },
    trim: true,
    set: value => {
      if (typeof value !== 'string') return value;
      const digits = value.replace(/\D/g, '');
      return /^\d{13}$/.test(digits)
        ? `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`
        : value.trim();
    },
    match: [/^\d{5}-\d{7}-\d$/, 'Enter a valid 13-digit Pakistan CNIC, e.g. 35202-1234567-1']
  },
  studentId:  { type: String, trim: true },
  university: { type: String, trim: true },
  department: { type: String, trim: true },
  semester:   { type: Number, min: 1, max: 12 },
  guardian:   { name: { type: String, trim: true }, phone: { type: String, trim: true } },
  isActive:   { type: Boolean, default: true }
}, { timestamps: true });

userSchema.index({ cnic: 1 }, { unique: true, sparse: true });

/* Hash the password only when it is new or changed */
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);       // load the user with .select('+password') first
};

/* Never send the password hash to the client */
userSchema.set('toJSON', { transform: (_doc, ret) => { delete ret.password; return ret; } });

module.exports = model('User', userSchema);
module.exports.PASSWORD_POLICY = PASSWORD_POLICY;
