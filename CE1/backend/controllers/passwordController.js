const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const email = require('../services/passwordEmail');
const hash = token => crypto.createHash('sha256').update(token).digest('hex');
const validPassword = password => typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password, 'utf8') <= 72;
const message = 'If an account exists for this email, a reset link will be sent. Check your inbox and spam folder.';

exports.forgot = async (req, res, next) => {
    const address = typeof req.body?.email === 'string' ? req.body?.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (!email.configured()) return res.status(503).json({ message: 'Password reset email is temporarily unavailable. Please try again later.' });
    try {
        const token = crypto.randomBytes(32).toString('hex');
        const tokenHash = hash(token);
        const user = await User.findOneAndUpdate({ email: address }, { $set: {
            passwordResetHash: tokenHash, passwordResetExpires: new Date(Date.now() + 20 * 60 * 1000)
        } });
        res.json({ message });
        if (user) {
            try { await email.sendReset(address, token); }
            catch {
                await User.updateOne({ _id: user._id, passwordResetHash: tokenHash }, { $unset: { passwordResetHash: 1, passwordResetExpires: 1 } });
                // Keep the response identical for registered and unregistered addresses.
                console.error('Password reset email delivery failed; check email provider configuration.');
            }
        }
        return;
    } catch (error) { next(error); }
};

exports.reset = async (req, res, next) => {
    const { token, password } = req.body || {};
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return res.status(400).json({ message: 'This reset link is invalid or expired. Request a new one.' });
    if (!validPassword(password)) return res.status(400).json({ message: 'Use at least 8 characters and no more than 72 UTF-8 bytes.' });
    try {
        const passwordHash = await bcrypt.hash(password, 12);
        // Consuming the token and changing the password is one atomic update.
        const user = await User.findOneAndUpdate({ passwordResetHash: hash(token), passwordResetExpires: { $gt: new Date() } }, {
            $set: { password: passwordHash }, $inc: { authVersion: 1 },
            $unset: { passwordResetHash: 1, passwordResetExpires: 1 }
        });
        if (!user) return res.status(400).json({ message: 'This reset link is invalid or expired. Request a new one.' });
        return res.json({ message: 'Password reset. Sign in with your new password.' });
    } catch (error) { next(error); }
};

exports.change = async (req, res, next) => {
    const { currentPassword, password } = req.body || {};
    if (typeof currentPassword !== 'string' || !currentPassword || !validPassword(password)) return res.status(400).json({ message: 'Enter your current password and a new password of at least 8 characters (maximum 72 UTF-8 bytes).' });
    if (password === currentPassword) return res.status(400).json({ message: 'Choose a different new password.' });
    try {
        const user = await User.findById(req.user.id).select('+password');
        if (!user || !await bcrypt.compare(currentPassword, user.password)) return res.status(400).json({ message: 'Current password is incorrect.' });
        const passwordHash = await bcrypt.hash(password, 12);
        const result = await User.updateOne({ _id: user._id, password: user.password }, {
            $set: { password: passwordHash }, $inc: { authVersion: 1 },
            $unset: { passwordResetHash: 1, passwordResetExpires: 1 }
        });
        if (!result.modifiedCount) return res.status(409).json({ message: 'Your password changed elsewhere. Sign in again.' });
        return res.json({ message: 'Password changed. Sign in again on your devices.' });
    } catch (error) { next(error); }
};
