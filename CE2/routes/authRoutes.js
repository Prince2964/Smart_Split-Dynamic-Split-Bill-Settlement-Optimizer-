const express = require("express");
const router = express.Router();

const {
    register,
    login,
    getMe
} = require("../controllers/authController");

const authMiddleware = require("../middleware/authMiddleware");

const passwords = require('../controllers/passwordController');
const rateLimit = require('../middleware/authRateLimit');
const emailKey = req => typeof req.body?.email === 'string' ? req.body?.email.trim().toLowerCase() : 'invalid';
router.post('/forgot-password', rateLimit('forgot-ip', 100), rateLimit('forgot-email', 3, emailKey), passwords.forgot);
router.post('/reset-password', rateLimit('reset-ip', 50), passwords.reset);
router.put('/me/password', authMiddleware, rateLimit('change-password', 10, req => req.user.id), passwords.change);

// Public routes
router.post("/register", register);
router.post("/login", rateLimit("login-email", 30, emailKey), login);

// Protected route
router.get("/me", authMiddleware, getMe);
router.put('/me/upi', authMiddleware, require('../controllers/paymentApprovalController').saveUpi);

module.exports = router;
