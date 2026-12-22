/* models/index.js - import every model from one place:
   const { User, Room, Booking } = require('./models'); */
module.exports = {
  Hostel:    require('./Hostel'),
  User:      require('./User'),
  Room:      require('./Room'),
  Booking:   require('./Booking'),
  Payment:   require('./Payment'),
  Complaint: require('./Complaint'),
  Facility:  require('./Facility'),
  Review:    require('./Review'),
  EmailCode: require('./EmailCode'),
  Notification: require('./Notification')
};
