const crypto = require('node:crypto');
const AuthAttempt = require('../models/AuthAttempt');

module.exports = function authRateLimit(scope, limit, identify = req => req.ip) {
    return async (req, res, next) => {
        const windowMs = 15 * 60 * 1000;
        const bucket = Math.floor(Date.now() / windowMs);
        const id = crypto.createHash('sha256').update(`${scope}:${bucket}:${identify(req)}`).digest('hex');
        try {
            const attempt = await AuthAttempt.findOneAndUpdate({ _id: id }, {
                $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 2) * windowMs) }
            }, { upsert: true, returnDocument: 'after' });
            if (attempt.count > limit) {
                res.set('Retry-After', String(Math.ceil(((bucket + 1) * windowMs - Date.now()) / 1000)));
                return res.status(429).json({ message: 'Too many attempts. Please try again in 15 minutes.' });
            }
            next();
        } catch (error) {
            if (error.code === 11000) return res.status(429).json({ message: 'Please wait before trying again.' });
            next(error);
        }
    };
};
