
const express = require("express");
const router = express.Router();

const {
    loginUser,
    registerUser,
    logoutUser
} = require("../controllers/authController");

// Login page
router.get("/login", (req, res) => {
    res.render("auth/login", { title: "Login" });
});

// Registration page
router.get("/register", (req, res) => {
    res.render("auth/register", { title: "Register" });
});

// Form submissions
router.post("/login", loginUser);
router.post("/register", registerUser);
router.post("/logout", logoutUser);

module.exports = router;