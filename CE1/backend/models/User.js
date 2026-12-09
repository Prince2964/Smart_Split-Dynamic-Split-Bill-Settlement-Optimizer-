const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        upiId: { type: String, default: '', trim: true, maxlength: 254 },
        authVersion: { type: Number, default: 0, select: false },
        passwordResetHash: { type: String, select: false },
        passwordResetExpires: { type: Date, select: false },
        password: {
            type: String,
            required: true,
            select: false
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("User", userSchema);
