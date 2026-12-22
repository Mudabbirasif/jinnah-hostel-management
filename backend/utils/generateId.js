/* utils/generateId.js - short readable IDs such as BK-3F9A1C, HM-77B2E0, RC-0A12FF */
const crypto = require('crypto');
module.exports = prefix => `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
