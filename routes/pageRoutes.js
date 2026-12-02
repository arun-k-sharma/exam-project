
const express = require("express");
const router = express.Router();
const { isAuthenticated, isStudent } =
    require("../middleware/authMiddleware");


const {
    getAvailableExams,
    getExamInstructions,
    startExam,
    getAttemptScreen,
    saveAnswer,
    submitExam
} = require("../controllers/studentExamController");


// Route to get exam instructions for a specific exam
router.get(
    "/student/exams/:id",
    isAuthenticated,
    isStudent,
    getExamInstructions
);

// Start examination
router.post(
    "/student/exams/:id/start",
    isAuthenticated,
    isStudent,
    startExam
);

// Save answer for a specific question in an attempt
router.post(
    "/student/attempts/:attemptId/answer",
    isAuthenticated,
    isStudent,
    saveAnswer
);

router.post(
    "/student/attempts/:attemptId/submit",
    isAuthenticated,
    isStudent,
    submitExam
);

// Display examination screen
router.get(
    "/student/attempts/:attemptId",
    isAuthenticated,
    isStudent,
    getAttemptScreen
);

// Route to get available exams for students
router.get(
    "/student/exams",
    isAuthenticated,
    isStudent,
    getAvailableExams
);

const { isAdmin } =
    require("../middleware/authMiddleware");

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


// Student dashboard route
router.get(
    "/student/dashboard",
    isAuthenticated,
    isStudent,
    (req, res) => {
        res.render("student/dashboard", {
            title: "Student Dashboard",
            user: req.session.user
        });
    }
);

// Admin dashboard route
router.get(
    "/admin/dashboard",
    isAuthenticated,
    isAdmin,
    (req, res) => {
        res.render("admin/dashboard", {
            title: "Admin Dashboard",
            user: req.session.user
        });
    }
);

module.exports = router;