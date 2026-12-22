/* models/Room.js
   One document per room (60 in total: 20 on Ground, 1st and 2nd floor).
   Each room embeds its 3 beds (A, B, C), so the availability grid needs only one query. */
const { Schema, model } = require('mongoose');

const FLOORS = ['Ground', '1st', '2nd'];                 // floor 0, 1, 2
const BED_STATUS = ['available', 'booked', 'maintenance'];

const bedSchema = new Schema({
  label:    { type: String, enum: ['A', 'B', 'C'], required: true },
  status:   { type: String, enum: BED_STATUS, default: 'available' },
  occupant: { type: Schema.Types.ObjectId, ref: 'User',    default: null },
  booking:  { type: Schema.Types.ObjectId, ref: 'Booking', default: null }
}, { _id: false });

const roomSchema = new Schema({
  label:       { type: String, required: true, unique: true, uppercase: true, trim: true },   // G01..G20, 101..120, 201..220
  floor:       { type: Number, required: true, enum: [0, 1, 2] },
  capacity:    { type: Number, default: 3, min: 1, max: 3 },
  rentPerSeat: { type: Number, default: 5000, min: 0 },
  beds:        { type: [bedSchema], default: () => ['A', 'B', 'C'].map(label => ({ label })) },
  notes:       { type: String, trim: true }
}, { timestamps: true });

roomSchema.index({ floor: 1, label: 1 });

/* ---- Virtuals used by the UI badges ---- */
roomSchema.virtual('floorName').get(function () { return FLOORS[this.floor]; });
roomSchema.virtual('availableBeds').get(function () { return (this.beds || []).filter(b => b.status === 'available').map(b => b.label); });
roomSchema.virtual('availableSeats').get(function () { return this.availableBeds.length; });
roomSchema.virtual('state').get(function () {            // green / amber / red in the grid
  const free = this.availableSeats;
  if (free === 0) return 'full';
  return free === (this.beds || []).length ? 'available' : 'partial';
});
roomSchema.set('toJSON', { virtuals: true });

/* ---- Helpers (call .save() afterwards) ---- */
roomSchema.methods.bookBed = function (label, userId, bookingId) {
  const bed = this.beds.find(b => b.label === label);
  if (!bed) throw new Error(`Bed ${label} does not exist in room ${this.label}`);
  if (bed.status !== 'available') throw new Error(`Bed ${label} in room ${this.label} is not available`);
  bed.status = 'booked'; bed.occupant = userId || null; bed.booking = bookingId || null;
  return this;
};
roomSchema.methods.releaseBed = function (label) {
  const bed = this.beds.find(b => b.label === label);
  if (!bed) throw new Error(`Bed ${label} does not exist in room ${this.label}`);
  bed.status = 'available'; bed.occupant = null; bed.booking = null;
  return this;
};

/* Build the 60 rooms (used by seed script) */
roomSchema.statics.buildAll = function (rent = 5000) {
  const rooms = [];
  for (let f = 0; f < 3; f++)
    for (let n = 1; n <= 20; n++)
      rooms.push({ label: (f === 0 ? 'G' : String(f)) + String(n).padStart(2, '0'), floor: f, rentPerSeat: rent });
  return rooms;
};

module.exports = model('Room', roomSchema);
module.exports.FLOORS = FLOORS;
