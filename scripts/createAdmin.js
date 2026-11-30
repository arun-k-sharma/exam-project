
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

const createAdmin = async () => {
    try {
        const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

        // Validate environment variables
        if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
            throw new Error("Admin credentials are missing in .env");
        }

        if (ADMIN_PASSWORD.length < 8) {
            throw new Error("Admin password must be at least 8 characters");
        }

        // Connect to MongoDB
        await mongoose.connect(process.env.MONGODB_URI);
        console.log("MongoDB connected");

        const email = ADMIN_EMAIL.trim().toLowerCase();

        // Check existing account
        const existingAdmin = await User.findOne({ email });

        if (existingAdmin) {
            console.log("An account with this email already exists.");
            return;
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 12);

        // Create admin
        const admin = await User.create({
            name: ADMIN_NAME.trim(),
            email,
            password: hashedPassword,
            role: "admin"
        });

        console.log("Admin created successfully!");
        console.log("Admin Email:", admin.email);

    } catch (error) {
        console.error("Admin Creation Error:", error.message);

    } finally {
        await mongoose.disconnect();
        console.log("Database connection closed");
    }
};

createAdmin();
