
const mongoose = require("mongoose");

const connectDB = async () => {
    try {
        if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required in backend/.env');
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });

        console.log("MongoDB connected successfully!");
    } catch (error) {
        console.error('MongoDB connection failed. Check that the Atlas cluster is running, the URI is current, and your IP is allowed.');
        throw new Error(`Database unavailable (${error.code || error.name})`);
    }
};

module.exports = connectDB;
