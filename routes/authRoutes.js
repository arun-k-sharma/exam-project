
const express = require("express");
const router = express.Router();

const { rateLimit } = require("express-rate-limit");

const {
    registerUser,
    loginUser,
    logoutUser
} = require("../controllers/authController");

const { isAuthenticated } =
    require("../middleware/authMiddleware");

// ==========================================
// LOGIN RATE LIMITER
// ==========================================

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,

    limit: 5,

    standardHeaders: true,

    legacyHeaders: false,

    // Successful logins do not count toward the limit
    skipSuccessfulRequests: true,

    handler: (req, res) => {
        return res.status(429).render("auth/login", {
            title: "Login",
            error: "Too many unsuccessful login attempts. Please try again after 15 minutes."
        });
    }
});

// ==========================================
// AUTH ROUTES
// ==========================================

router.post("/register", registerUser);

router.post("/login", loginLimiter, loginUser);

router.post("/logout", isAuthenticated, logoutUser);

module.exports = router;
