const express = require("express");
const router = express.Router();

const {
    register,
    login,
    getMe
} = require("../controllers/authController");

const authMiddleware = require("../middleware/authMiddleware");

// Public routes
router.post("/register", register);
router.post("/login", login);

// Protected route
router.get("/me", authMiddleware, getMe);
router.put('/me/upi', authMiddleware, require('../controllers/paymentApprovalController').saveUpi);

module.exports = router;
