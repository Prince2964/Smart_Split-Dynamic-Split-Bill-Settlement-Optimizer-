const mongoose = require('mongoose');

// Fixed windows persist across restarts. Keys are hashes, not emails or IPs.
const schema = new mongoose.Schema({
    _id: String,
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, expires: 0 }
});
module.exports = mongoose.model('AuthAttempt', schema);
