const express = require("express");
const router = express.Router();

const {
    isAuthenticated,
    isAdmin,
    isStudent
} = require("../middleware/authMiddleware");

// Any logged-in user
router.get("/dashboard", isAuthenticated, (req, res) => {
    res.json({
        message: "Welcome to your dashboard",
        user: req.session.user
    });
});

// Admin only
router.get("/admin", isAdmin, (req, res) => {
    res.send("Welcome Admin!");
});

// Student only
router.get("/student", isStudent, (req, res) => {
    res.send("Welcome Student!");
});

module.exports = router;